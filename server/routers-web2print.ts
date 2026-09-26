import { router, protectedProcedure, adminProcedure } from "./_core/trpc";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { getDb } from "./db";
import { orders, orderItems } from "../drizzle/schema";
import { storageGetSignedUrl } from "./storage";
import { ENV } from "./_core/env";
import {
  createFileValidation,
  getFileValidationById,
  getOrderFileValidations,
  updateFileValidationStatus,
  validateDPI,
  validateColorMode,
  validateBleed,
  validateSafetyMargin,
  getPendingFileValidations,
  getRejectedFileValidations,
  getApprovedFileValidations,
  countFileValidationsByStatus,
} from "./db-web2print";

function imageDimensions(bytes: Buffer, contentType: string) {
  if (contentType === "image/png" && bytes.length >= 24 && bytes.toString("ascii", 1, 4) === "PNG") {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (contentType === "image/jpeg" || contentType === "image/jpg") {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset += 1; continue; }
      const marker = bytes[offset + 1];
      const length = bytes.readUInt16BE(offset + 2);
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
      }
      offset += 2 + length;
    }
  }
  return null;
}

function parseDimensions(value: unknown) {
  const match = String(value ?? "").replace(",", ".").match(/([\d.]+)\s*[x×]\s*([\d.]+)/i);
  return match ? { widthM: Number(match[1]), heightM: Number(match[2]) } : null;
}

/**
 * Web2Print Router - Validação e Gestão de Arquivos
 */
export const web2printRouter = router({
  /** Estrutura preparada para Replicate ou outro provedor de upscaling. */
  upscaleImage: adminProcedure
    .input(z.object({ orderId: z.number(), orderItemId: z.number() }))
    .mutation(async ({ input }) => {
      if (!ENV.upscaleApiKey || !ENV.upscaleEndpoint) {
        return { status: "not_configured" as const, message: "O serviço de Upscaling por IA ainda não está configurado. Adicione UPSCALE_API_KEY e UPSCALE_API_ENDPOINT nas variáveis seguras do servidor." };
      }
      const db = await getDb();
      if (!db) throw new Error("Banco de dados indisponível");
      const [row] = await db.select({ artFileUrl: orderItems.artFileUrl })
        .from(orderItems).innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(and(eq(orders.id, input.orderId), eq(orderItems.id, input.orderItemId))).limit(1);
      if (!row?.artFileUrl) throw new Error("Este item não possui uma imagem para melhorar");
      const extension = row.artFileUrl.split(".").pop()?.toLowerCase() ?? "";
      if (!['jpg', 'jpeg', 'png'].includes(extension)) {
        return { status: "unsupported" as const, message: "O Upscaling por IA está disponível somente para imagens JPEG ou PNG." };
      }
      const storageKey = row.artFileUrl.replace(/^\/manus-storage\//, "");
      const imageUrl = await storageGetSignedUrl(storageKey);
      // O contrato abaixo é compatível com provedores que recebem image_url e scale.
      // Ao contratar o serviço, adapte apenas o payload/resposta se o provedor exigir outro formato.
      const response = await fetch(ENV.upscaleEndpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${ENV.upscaleApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ image_url: imageUrl, scale: 2 }),
      });
      if (!response.ok) throw new Error(`O serviço de Upscaling retornou HTTP ${response.status}`);
      const result = await response.json().catch(() => ({})) as { id?: string; output?: string | string[]; output_url?: string };
      return { status: "submitted" as const, message: "Imagem enviada para o serviço de Upscaling por IA.", jobId: result.id ?? null, outputUrl: Array.isArray(result.output) ? result.output[0] ?? null : result.output ?? result.output_url ?? null };
    }),
  /** Analisa resolução e metadados técnicos do arquivo atual do item. */
  preflight: adminProcedure
    .input(z.object({ orderId: z.number(), orderItemId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return null;
      const [row] = await db.select({
        orderId: orders.id,
        orderItemId: orderItems.id,
        artFileUrl: orderItems.artFileUrl,
        fileName: orderItems.artFileUrl,
        customDimensions: orderItems.customDimensions,
      }).from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(and(eq(orders.id, input.orderId), eq(orderItems.id, input.orderItemId)))
        .limit(1);
      if (!row?.artFileUrl) return null;

      const originalFileName = decodeURIComponent(row.artFileUrl.split("/").pop() ?? "arquivo").replace(/_[a-f0-9]{8}(?=\.[^.]+$)/i, "");
      const extension = originalFileName.split(".").pop()?.toLowerCase() ?? "";
      const contentType = extension === "jpg" || extension === "jpeg" ? "image/jpeg" : extension === "png" ? "image/png" : "application/octet-stream";
      let bytes: Buffer | null = null;
      try {
        const key = row.artFileUrl.replace(/^\/manus-storage\//, "");
        const signedUrl = await storageGetSignedUrl(key);
        const response = await fetch(signedUrl);
        if (response.ok) bytes = Buffer.from(await response.arrayBuffer());
      } catch {
        // O painel ainda mostra a análise pendente caso o storage esteja indisponível.
      }

      const dimensions = bytes ? imageDimensions(bytes, contentType) : null;
      const physical = parseDimensions(row.customDimensions);
      const dpi = dimensions && physical && physical.widthM > 0 && physical.heightM > 0
        ? Math.round(Math.min(dimensions.width / (physical.widthM * 100 / 2.54), dimensions.height / (physical.heightM * 100 / 2.54)))
        : null;
      const isProfessional = ["pdf", "cdr", "psd", "ai", "eps"].includes(extension);
      const expectedRatio = physical && physical.heightM > 0 ? physical.widthM / physical.heightM : null;
      const actualRatio = dimensions && dimensions.height > 0 ? dimensions.width / dimensions.height : null;
      const proportionOk = expectedRatio === null || actualRatio === null || Math.abs(expectedRatio - actualRatio) / expectedRatio <= 0.05;
      const quality = dpi === null ? "unknown" : dpi < 100 ? "poor" : dpi < 200 ? "medium" : "good";
      const colorMode = isProfessional ? "A conferir no arquivo" : "RGB ou não identificado";
      const issues = [
        dpi !== null && dpi < 100 ? "Resolução abaixo de 100 DPI: risco alto de pixelização." : null,
        dpi !== null && dpi >= 100 && dpi < 200 ? "Resolução abaixo dos 200 DPI recomendados para melhor nitidez." : null,
        !isProfessional && extension !== "pdf" ? "⚠️ Risco de variação de cor: arquivo enviado em RGB." : null,
        !proportionOk ? "❌ Proporção Incorreta: a proporção do arquivo não corresponde às medidas compradas." : null,
      ].filter(Boolean);
      return {
        fileName: originalFileName,
        extension: extension.toUpperCase(),
        fileSize: bytes?.length ?? null,
        widthPx: dimensions?.width ?? null,
        heightPx: dimensions?.height ?? null,
        dpi,
        quality,
        colorMode,
        isProfessional,
        proportionOk,
        issues,
      };
    }),
  /**
   * Criar validação de arquivo
   */
  createValidation: adminProcedure
    .input(
      z.object({
        orderId: z.number(),
        fileName: z.string(),
        fileSize: z.number(),
        dpi: z.number().optional(),
        colorMode: z.string().optional(),
        hasBleed: z.boolean().optional(),
        hasSafeMargin: z.boolean().optional(),
        issues: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      return await createFileValidation({
        ...input,
        status: "enviado",
        validatedBy: ctx.user.id,
      });
    }),

  /**
   * Obter validação de arquivo
   */
  getValidation: protectedProcedure
    .input(z.object({ validationId: z.number() }))
    .query(async ({ input }) => {
      return await getFileValidationById(input.validationId);
    }),

  /**
   * Obter validações de um pedido
   */
  getOrderValidations: protectedProcedure
    .input(z.object({ orderId: z.number() }))
    .query(async ({ input }) => {
      return await getOrderFileValidations(input.orderId);
    }),

  /**
   * Atualizar status de validação
   */
  updateValidationStatus: adminProcedure
    .input(
      z.object({
        validationId: z.number(),
        status: z.enum(["enviado", "em_analise", "aprovado", "correcao_solicitada", "rejeitado"]),
        issues: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      return await updateFileValidationStatus(
        input.validationId,
        input.status,
        input.issues,
        ctx.user.id
      );
    }),

  /**
   * Validar DPI
   */
  validateDPI: protectedProcedure
    .input(z.object({ dpi: z.number(), minDPI: z.number().default(300) }))
    .query(async ({ input }) => {
      return validateDPI(input.dpi, input.minDPI);
    }),

  /**
   * Validar modo de cor
   */
  validateColorMode: protectedProcedure
    .input(z.object({ colorMode: z.string(), requiredMode: z.string().default("CMYK") }))
    .query(async ({ input }) => {
      return validateColorMode(input.colorMode, input.requiredMode);
    }),

  /**
   * Validar sangria
   */
  validateBleed: protectedProcedure
    .input(z.object({ hasBleed: z.boolean() }))
    .query(async ({ input }) => {
      return validateBleed(input.hasBleed);
    }),

  /**
   * Validar margem de segurança
   */
  validateSafetyMargin: protectedProcedure
    .input(z.object({ hasSafeMargin: z.boolean() }))
    .query(async ({ input }) => {
      return validateSafetyMargin(input.hasSafeMargin);
    }),

  /**
   * Obter validações pendentes
   */
  getPendingValidations: adminProcedure.query(async () => {
    return await getPendingFileValidations();
  }),

  /**
   * Obter validações rejeitadas
   */
  getRejectedValidations: adminProcedure
    .input(z.object({ limit: z.number().default(50) }))
    .query(async ({ input }) => {
      return await getRejectedFileValidations(input.limit);
    }),

  /**
   * Obter validações aprovadas
   */
  getApprovedValidations: adminProcedure
    .input(z.object({ limit: z.number().default(50) }))
    .query(async ({ input }) => {
      return await getApprovedFileValidations(input.limit);
    }),

  /**
   * Contar validações por status
   */
  countByStatus: adminProcedure.query(async () => {
    return await countFileValidationsByStatus();
  }),
});
