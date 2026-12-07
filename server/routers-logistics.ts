/**
 * Módulo de Logística — Melhor Envio API v2
 *
 * Sub-routers:
 *  - logistics.settings   → configurações (token, email, CEP, sandbox)
 *  - logistics.carriers   → transportadoras sincronizadas do ME
 *  - logistics.shipping   → cálculo de frete
 *  - logistics.shipments  → expedições e etiquetas
 *  - logistics.tracking   → rastreamento
 */

import { router, publicProcedure } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getDb } from "./db";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";
import { logisticsSettings, carriers, shipments, trackingEvents, orders, localDeliveryRules, customerAccounts, orderItems } from "../drizzle/schema";
import { eq, and, like, or, getTableColumns } from "drizzle-orm";
import {
  getMeProfile,
  listShipmentCompanies,
  calculateShipping,
  addToCart,
  checkoutShipment,
  printLabel,
  trackShipment,
  type CalculateShippingInput,
  type MeCartItem,
} from "./melhorenvio-api";
import { geocodeDestination, parseLocalDistanceBands, resolveDistanceForSettings } from "./local-distance";
import { findCarrierFreeShippingRule, findLocalFreeShippingRule, normalizeFreeShippingRules, shouldResolveDistanceForFreeShipping } from "../shared/free-shipping-rules";
import { evaluateGlobalFreeShipping, globalFreeShippingReasonMessage } from "../shared/global-free-shipping";

// A conta oficial da Maria Imprime utiliza somente o ambiente de Produção.
// Nunca reutilizar o valor persistido de sandbox nas chamadas à API.
const MELHOR_ENVIO_SANDBOX = false;

export function hasLogisticsAccess(role: unknown): boolean {
  return role === "admin" || role === "superadmin";
}

export function isCarrierLimitRestriction(error: unknown): boolean {
  return /peso|weight|dimens|dimension|altura|height|largura|width|comprimento|length|limite|limit|exceed|exced/i.test(String(error ?? ""));
}

// Aceita a sessão administrativa oficial ou Manus OAuth, sempre restrita a admin/superadmin.
const adminProcedure = adminOrManusAuthProcedure.use(({ ctx, next }) => {
  if (!hasLogisticsAccess((ctx as any).adminUser?.role)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Acesso restrito a administradores." });
  }
  return next({ ctx });
});

// Helper: garante conexão com o banco
async function requireDb(): Promise<NonNullable<Awaited<ReturnType<typeof getDb>>>> {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  return db as NonNullable<typeof db>;
}

// Helper: busca as configurações salvas
async function getSettings() {
  const db = await requireDb();
  const rows = await db.select().from(logisticsSettings).limit(1);
  return rows[0] ?? null;
}

const DEFAULT_MOTO_LIMITS = {
  maxWeightKg: 10,
  maxWidthCm: 100,
  maxHeightCm: 100,
  maxLengthCm: 100,
  maxCartItems: 1,
} as const;

function getMotoLimits(settings: Awaited<ReturnType<typeof getSettings>>) {
  return {
    maxWeightKg: Number(settings?.motoMaxWeightKg ?? DEFAULT_MOTO_LIMITS.maxWeightKg),
    maxWidthCm: Number(settings?.motoMaxWidthCm ?? DEFAULT_MOTO_LIMITS.maxWidthCm),
    maxHeightCm: Number(settings?.motoMaxHeightCm ?? DEFAULT_MOTO_LIMITS.maxHeightCm),
    maxLengthCm: Number(settings?.motoMaxLengthCm ?? DEFAULT_MOTO_LIMITS.maxLengthCm),
    maxCartItems: Number(settings?.motoMaxCartItems ?? DEFAULT_MOTO_LIMITS.maxCartItems),
  };
}

async function requireSettings() {
  const s = await getSettings();
  if (!s?.accessToken) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Token do Melhor Envio não configurado. Acesse Logística → Configurações.",
    });
  }
  return s;
}

// ─────────────────────────────────────────────────────────────────────────────
// settings router
// ─────────────────────────────────────────────────────────────────────────────

const settingsRouter = router({
  get: adminProcedure.query(async () => {
    const s = await getSettings();
    if (!s) return null;
    return {
      ...s,
      accessToken: s.accessToken ? "***SAVED***" : null,
      hasToken: !!s.accessToken,
    };
  }),

  getMotoLimits: publicProcedure.query(async () => getMotoLimits(await getSettings())),

  save: adminProcedure
    .input(
      z.object({
        accessToken: z.string().optional(),
        email: z.string().email().optional().or(z.literal("")),
        originCep: z.string().regex(/^\d{8}$/, "CEP deve ter 8 dígitos").optional(),
        senderName: z.string().optional(),
        senderPhone: z.string().optional(),
        senderDocument: z.string().optional(),
        senderAddress: z.string().optional(),
        senderNumber: z.string().optional(),
        senderComplement: z.string().optional(),
        senderDistrict: z.string().optional(),
        senderCity: z.string().optional(),
        senderStateAbbr: z.string().max(2).optional(),
        sandbox: z.boolean().optional(),
        // Horário limite de produção (cut-off) no formato HH:MM
        cutoffTime: z.string().regex(/^\d{2}:\d{2}$/, "Formato HH:MM").optional(),
        motoMaxWeightKg: z.number().positive().max(100000).optional(),
        motoMaxWidthCm: z.number().positive().max(100000).optional(),
        motoMaxHeightCm: z.number().positive().max(100000).optional(),
        motoMaxLengthCm: z.number().positive().max(100000).optional(),
        motoMaxCartItems: z.number().int().positive().max(1000).optional(),
        localOriginAddress: z.string().max(255).optional(),
        localOriginLatitude: z.number().min(-90).max(90).nullable().optional(),
        localOriginLongitude: z.number().min(-180).max(180).nullable().optional(),
        localDeliveryRadiusKm: z.number().positive().max(500).optional(),
        localDistanceBands: z.array(z.object({
          minKm: z.number().min(0),
          maxKm: z.number().positive(),
          motoPrice: z.number().min(0),
          carPrice: z.number().min(0),
          deliveryDays: z.number().int().min(0),
        })).max(20).optional(),
        freeShippingEnabled: z.boolean().optional(),
        freeShippingMinOrderValue: z.number().min(0).max(10000000).optional(),
        freeShippingMaxWeightKg: z.number().min(0).max(100000).optional(),
        freeShippingMaxDistanceKm: z.number().min(0).max(10000).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const existing = await getSettings();

      const tokenToSave =
        input.accessToken && input.accessToken !== "***SAVED***"
          ? input.accessToken
          : existing?.accessToken ?? null;

      const data = {
        accessToken: tokenToSave,
        email: input.email || existing?.email || null,
        originCep: input.originCep ?? existing?.originCep ?? null,
        senderName: input.senderName ?? existing?.senderName ?? null,
        senderPhone: input.senderPhone ?? existing?.senderPhone ?? null,
        senderDocument: input.senderDocument ?? existing?.senderDocument ?? null,
        senderAddress: input.senderAddress ?? existing?.senderAddress ?? null,
        senderNumber: input.senderNumber ?? existing?.senderNumber ?? null,
        senderComplement: input.senderComplement ?? existing?.senderComplement ?? null,
        senderDistrict: input.senderDistrict ?? existing?.senderDistrict ?? null,
        senderCity: input.senderCity ?? existing?.senderCity ?? null,
        senderStateAbbr: input.senderStateAbbr ?? existing?.senderStateAbbr ?? null,
        sandbox: MELHOR_ENVIO_SANDBOX,
        cutoffTime: input.cutoffTime ?? existing?.cutoffTime ?? "13:00",
        motoMaxWeightKg: String(input.motoMaxWeightKg ?? existing?.motoMaxWeightKg ?? DEFAULT_MOTO_LIMITS.maxWeightKg),
        motoMaxWidthCm: String(input.motoMaxWidthCm ?? existing?.motoMaxWidthCm ?? DEFAULT_MOTO_LIMITS.maxWidthCm),
        motoMaxHeightCm: String(input.motoMaxHeightCm ?? existing?.motoMaxHeightCm ?? DEFAULT_MOTO_LIMITS.maxHeightCm),
        motoMaxLengthCm: String(input.motoMaxLengthCm ?? existing?.motoMaxLengthCm ?? DEFAULT_MOTO_LIMITS.maxLengthCm),
        motoMaxCartItems: input.motoMaxCartItems ?? existing?.motoMaxCartItems ?? DEFAULT_MOTO_LIMITS.maxCartItems,
        localOriginAddress: input.localOriginAddress ?? existing?.localOriginAddress ?? null,
        localOriginLatitude: input.localOriginLatitude === undefined ? existing?.localOriginLatitude ?? null : input.localOriginLatitude === null ? null : String(input.localOriginLatitude),
        localOriginLongitude: input.localOriginLongitude === undefined ? existing?.localOriginLongitude ?? null : input.localOriginLongitude === null ? null : String(input.localOriginLongitude),
        localDeliveryRadiusKm: String(input.localDeliveryRadiusKm ?? existing?.localDeliveryRadiusKm ?? 50),
        localDistanceBands: JSON.stringify(input.localDistanceBands ?? parseLocalDistanceBands(existing?.localDistanceBands)),
        freeShippingEnabled: input.freeShippingEnabled ?? existing?.freeShippingEnabled ?? false,
        freeShippingMinOrderValue: String(input.freeShippingMinOrderValue ?? existing?.freeShippingMinOrderValue ?? 0),
        freeShippingMaxWeightKg: String(input.freeShippingMaxWeightKg ?? existing?.freeShippingMaxWeightKg ?? 0),
        freeShippingMaxDistanceKm: String(input.freeShippingMaxDistanceKm ?? existing?.freeShippingMaxDistanceKm ?? 0),
      };

      if (existing) {
        await db.update(logisticsSettings).set(data).where(eq(logisticsSettings.id, existing.id));
      } else {
        await db.insert(logisticsSettings).values(data);
      }

      return { success: true };
    }),

  geocodeOrigin: adminProcedure
    .input(z.object({ query: z.string().min(5).max(500) }))
    .mutation(async ({ input }) => {
      const coordinates = await geocodeDestination(input.query);
      if (!coordinates) throw new TRPCError({ code: "NOT_FOUND", message: "Não foi possível localizar esse endereço no mapa." });
      return coordinates;
    }),

  testConnection: adminProcedure.mutation(async () => {
    const s = await requireSettings();
    try {
      const profile = await getMeProfile(s.accessToken!, MELHOR_ENVIO_SANDBOX);
      return {
        success: true,
        user: `${profile.firstname} ${profile.lastname} (${profile.email})`,
        sandbox: MELHOR_ENVIO_SANDBOX,
      };
    } catch (err: any) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Falha na conexão: ${err.message}`,
      });
    }
  }),
});

// ─────────────────────────────────────────────────────────────────────────────
// carriers router
// ─────────────────────────────────────────────────────────────────────────────

const carriersRouter = router({
  list: adminProcedure.query(async () => {
    const db = await requireDb();
    return db.select().from(carriers).orderBy(carriers.name);
  }),

  sync: adminProcedure.mutation(async () => {
    const db = await requireDb();
    const s = await requireSettings();
    const companies = await listShipmentCompanies(s.accessToken!, MELHOR_ENVIO_SANDBOX);

    let created = 0;
    let updated = 0;

    for (const company of companies) {
      const code = company.name
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "");
      const existing = await db
        .select()
        .from(carriers)
        .where(eq(carriers.companyId, company.id))
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(carriers)
          .set({ name: company.name, logoUrl: company.picture })
          .where(eq(carriers.companyId, company.id));
        updated++;
      } else {
        await db.insert(carriers).values({
          companyId: company.id,
          name: company.name,
          code,
          logoUrl: company.picture,
          isActive: true,
        });
        created++;
      }
    }

    return { success: true, created, updated, total: companies.length };
  }),

  toggle: adminProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      await db
        .update(carriers)
        .set({ isActive: input.isActive })
        .where(eq(carriers.id, input.id));
      return { success: true };
    }),
});

// ─────────────────────────────────────────────────────────────────────────────
// shipping router (cálculo de frete)
// ─────────────────────────────────────────────────────────────────────────────

const shippingRouter = router({
  // Cálculo público de frete — acessível por clientes e visitantes
  calculate: publicProcedure
    .input(
      z.object({
        destinationCep: z.string().regex(/^\d{8}$/, "CEP deve ter 8 dígitos"),
        weight: z.number().positive().default(1),
        height: z.number().positive().default(5),
        width: z.number().positive().default(30),
        length: z.number().positive().default(40),
        itemCount: z.number().int().positive().default(1),
        insuranceValue: z.number().optional(),
        destinationLatitude: z.preprocess((value) => value == null ? undefined : value, z.number().min(-90).max(90).optional()).optional(),
        destinationLongitude: z.preprocess((value) => value == null ? undefined : value, z.number().min(-180).max(180).optional()).optional(),
        destinationAddress: z.preprocess((value) => value == null ? undefined : value, z.string().max(500).optional()).optional(),
        destinationState: z.preprocess((value) => value == null ? undefined : value, z.string().length(2).optional()).optional(),
        subtotal: z.preprocess((value) => value == null ? undefined : value, z.number().min(0).optional()).optional(),
        productFreeShippingRules: z.preprocess((value) => value == null ? undefined : value, z.array(z.unknown()).optional()).optional(),
        allProductsGlobalFreeShippingEligible: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();

      // Buscar configurações para obter o cut-off
      const settings = await getSettings();
      const cutoffTime = settings?.cutoffTime ?? "13:00";
      const motoLimits = getMotoLimits(settings);
      const motoLimitTolerance = 0.001;

      // Verificar se o horário atual já passou do cut-off (fuso de Brasília, UTC-3)
      const nowBrasilia = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
      const [cutoffHour, cutoffMin] = cutoffTime.split(":").map(Number);
      const isPastCutoff =
        nowBrasilia.getHours() > cutoffHour ||
        (nowBrasilia.getHours() === cutoffHour && nowBrasilia.getMinutes() >= cutoffMin);

      // 1. Opção fixa: Retirar na Loja (sempre disponível)
      const results: Array<{
        id: string | number;
        name: string;
        company: string;
        logoUrl: string | null;
        price: number;
        deliveryDays: number;
        isFixed: boolean;
        fixedType?: string;
        originalPrice?: number;
        globalFreeShippingApplied?: boolean;
        freeShippingApplied?: boolean;
        freeShippingReason?: string;
      }> = [
        {
          id: "retirada",
          name: "Retirar na Loja",
          company: "Retirada Presencial",
          logoUrl: null,
          price: 0,
          deliveryDays: 0,
          isFixed: true,
          fixedType: "pickup",
        },
      ];

      // 2. Verificar regras de entrega local por faixa de CEP
      // Busca regras onde o CEP do cliente está dentro da faixa (cepStart <= cep <= cepEnd)
      let matchedLocalCepRule = false;
      try {
        const cepClean = input.destinationCep.replace(/\D/g, "");
        const cepNum = parseInt(cepClean, 10);

        // Buscar regras ativas onde o CEP está na faixa
        const localRules = await db.select().from(localDeliveryRules).where(eq(localDeliveryRules.isActive, true));

        for (const rule of localRules) {
          const ruleStart = parseInt(rule.cepStart, 10);
          const ruleEnd = parseInt(rule.cepEnd, 10);

          // Verificar se o CEP do cliente está dentro da faixa
          if (cepNum >= ruleStart && cepNum <= ruleEnd) {
            matchedLocalCepRule = true;
            // A quantidade de itens não pode ser comparada com o limite global
            // da logística aqui: em carrinhos mistos, o limite de itens é
            // individual de cada produto e é validado no frontend com os
            // limites recebidos em cada item. O endpoint conhece apenas o
            // peso consolidado do pacote.
            const exceedsMotoLimits =
              rule.deliveryType === "moto" &&
              input.weight > motoLimits.maxWeightKg + motoLimitTolerance;
            if (exceedsMotoLimits) continue;
            // Se passou do cut-off, soma +1 dia útil ao prazo de entrega local
            const baseDays = Number(rule.deliveryDays ?? 0);
            const adjustedDays = baseDays === 0 ? 0 : (isPastCutoff ? baseDays + 1 : baseDays);

            results.push({
              id: `local_${rule.id}`,
              name: rule.description || `Entrega Local - ${rule.deliveryType === "moto" ? "Moto" : "Carro"}`,
              company: "Entrega Local",
              logoUrl: null,
              price: parseFloat(rule.price as any),
              deliveryDays: adjustedDays,
              isFixed: true,
              fixedType: "local",
            });
          }
        }
      } catch (_) {
        // Silencioso: falha na validação de CEP não bloqueia o cálculo
      }

      // 2b. Quando não há faixa de CEP, usa a rota real (OSRM) e a tabela de faixas por km.
      let destinationLocation: { latitude: number; longitude: number } | null = null;
      let calculatedDistanceKm: number | null = null;
      if (shouldResolveDistanceForFreeShipping(matchedLocalCepRule, settings?.freeShippingEnabled, input.productFreeShippingRules ?? []) && (settings?.localOriginLatitude || settings?.localOriginAddress)) {
        try {
          const distance = await resolveDistanceForSettings(settings, {
            latitude: input.destinationLatitude,
            longitude: input.destinationLongitude,
              postalCode: input.destinationCep,
              query: input.destinationAddress,
          });
          if (distance) {
            destinationLocation = distance.destination ?? null;
            calculatedDistanceKm = distance.distanceKm ?? null;
          }
            if (distance?.band && distance.withinRadius) {
            const adjustedDays = distance.band.deliveryDays === 0
              ? 0
              : (isPastCutoff ? distance.band.deliveryDays + 1 : distance.band.deliveryDays);
            const motoBlocked = input.weight > motoLimits.maxWeightKg + motoLimitTolerance;
            if (!motoBlocked) {
              results.push({ id: `distance_moto_${Math.round(distance.distanceKm * 100)}`, name: "Entrega Local - Moto", company: "Entrega Local", logoUrl: null, price: distance.band.motoPrice, deliveryDays: adjustedDays, isFixed: true, fixedType: "local-distance" });
            }
            results.push({ id: `distance_car_${Math.round(distance.distanceKm * 100)}`, name: "Entrega Local - Carro", company: "Entrega Local", logoUrl: null, price: distance.band.carPrice, deliveryDays: adjustedDays, isFixed: true, fixedType: "local-distance" });
          }
        } catch (_) {
          // Nominatim/OSRM são auxiliares; o cálculo de transportadoras continua disponível.
        }
      }

      const globalFreeShipping = evaluateGlobalFreeShipping(settings, input.subtotal ?? 0, input.weight, calculatedDistanceKm, input.allProductsGlobalFreeShippingEligible !== false);
      const useGlobalFreeShipping = globalFreeShipping.enabled;

      // 3. Cotações do Melhor Envio (se token configurado)
      try {
        if (settings?.accessToken && settings.originCep) {
          // Buscar transportadoras ativas do banco de dados
          const activeCarriers = await db
            .select()
            .from(carriers)
            .where(eq(carriers.isActive, true));
          
          // Criar um mapa de companyId -> isActive para filtro rápido
          const activeCarrierMap = new Map(
            activeCarriers.map((c) => [c.companyId, true])
          );

          const payload: CalculateShippingInput = {
            from: { postal_code: settings.originCep },
            to: { postal_code: input.destinationCep },
            package: {
              height: input.height,
              width: input.width,
              length: input.length,
              weight: input.weight,
            },
            options: {
              insurance_value: input.insuranceValue ?? 0,
              receipt: false,
              own_hand: false,
            },
          };
          const quotes = await calculateShipping(settings.accessToken, MELHOR_ENVIO_SANDBOX, payload);
          const restrictedCarriers: Array<{ id: string | number; name: string; company: string }> = [];
          for (const q of quotes) {
            // Filtrar apenas transportadoras ativas
            if (!q.error && activeCarrierMap.has(q.company.id)) {
              results.push({
                id: q.id,
                name: q.name,
                company: q.company.name,
                logoUrl: q.company.picture ?? null,
                price: parseFloat(q.custom_price || q.price),
                deliveryDays: q.custom_delivery_time ?? q.delivery_time ?? 0,
                isFixed: false,
              });
            } else if (q.error && activeCarrierMap.has(q.company.id) && isCarrierLimitRestriction(q.error)) {
              restrictedCarriers.push({
                id: q.id,
                name: q.name,
                company: q.company.name,
              });
            }
          }

          const freeRuleSets = (input.productFreeShippingRules ?? []).map(normalizeFreeShippingRules);
          const subtotal = input.subtotal ?? 0;
          const localRule = !useGlobalFreeShipping && freeRuleSets.length > 0 && freeRuleSets.every(r => r.localEnabled)
            ? freeRuleSets.map(r => findLocalFreeShippingRule(r, calculatedDistanceKm ?? -1, subtotal, input.weight)).find(Boolean)
            : undefined;
          const carrierRule = !useGlobalFreeShipping && freeRuleSets.length > 0 && freeRuleSets.every(r => r.carriersEnabled)
            ? freeRuleSets.map(r => findCarrierFreeShippingRule(r, input.destinationState ?? "", subtotal, input.weight)).find(Boolean)
            : undefined;
          const adjustedQuotes = results.map(option => {
            const isLocal = option.fixedType === "local" || option.fixedType === "local-distance";
            if (localRule && option.fixedType === "pickup" && Number(localRule.pickupDiscount ?? 0) > 0) return { ...option, price: -Number(localRule.pickupDiscount), pickupDiscountApplied: Number(localRule.pickupDiscount), freeShippingReason: "Desconto de retirada por distância" };
            if ((globalFreeShipping.eligible || localRule) && isLocal && option.fixedType !== "pickup") return { ...option, originalPrice: option.price, price: 0, globalFreeShippingApplied: globalFreeShipping.eligible, freeShippingApplied: true, freeShippingReason: globalFreeShipping.eligible ? globalFreeShippingReasonMessage(globalFreeShipping) : "Regra local por distância" };
            return option;
          });
          if (globalFreeShipping.eligible || carrierRule) {
            const carrierOptions = adjustedQuotes.filter(option => !option.isFixed);
            const cheapest = carrierOptions.sort((a, b) => a.price - b.price)[0];
            if (cheapest) { cheapest.globalFreeShippingApplied = globalFreeShipping.eligible; cheapest.originalPrice = cheapest.price; cheapest.price = 0; cheapest.freeShippingApplied = true; cheapest.freeShippingReason = globalFreeShipping.eligible ? globalFreeShippingReasonMessage(globalFreeShipping) : "Regra por UF"; }
          }
          return { quotes: adjustedQuotes.map(option => ({ ...option, globalFreeShipping })), cutoffTime, isPastCutoff, restrictedCarriers, destinationLocation, distanceKm: calculatedDistanceKm, freeShipping: { localApplied: globalFreeShipping.eligible || !!localRule, carrierApplied: globalFreeShipping.eligible || !!carrierRule, globalApplied: globalFreeShipping.eligible, reason: globalFreeShippingReasonMessage(globalFreeShipping), pickupDiscount: localRule?.pickupDiscount ?? 0 } };
        }
      } catch (_) {
        // Silencioso: falha no ME não bloqueia as opções fixas
      }

      // Retorna resultados + metadados do cut-off para uso no frontend
      const freeRuleSets = (input.productFreeShippingRules ?? []).map(normalizeFreeShippingRules);
      const subtotal = input.subtotal ?? 0;
      const localRule = !useGlobalFreeShipping && freeRuleSets.length > 0 && freeRuleSets.every(r => r.localEnabled)
        ? freeRuleSets.map(r => findLocalFreeShippingRule(r, calculatedDistanceKm ?? -1, subtotal, input.weight)).find(Boolean)
        : undefined;
      const carrierRule = !useGlobalFreeShipping && freeRuleSets.length > 0 && freeRuleSets.every(r => r.carriersEnabled)
        ? freeRuleSets.map(r => findCarrierFreeShippingRule(r, input.destinationState ?? "", subtotal, input.weight)).find(Boolean)
        : undefined;
      const adjustedQuotes = results.map(option => {
        if (localRule && option.fixedType === "pickup" && Number(localRule.pickupDiscount ?? 0) > 0) return { ...option, price: -Number(localRule.pickupDiscount), pickupDiscountApplied: Number(localRule.pickupDiscount), freeShippingReason: "Desconto de retirada por distância" };
        return option.fixedType !== "pickup" && (globalFreeShipping.eligible || localRule) && (option.fixedType === "local" || option.fixedType === "local-distance") ? { ...option, originalPrice: option.price, price: 0, globalFreeShippingApplied: globalFreeShipping.eligible, freeShippingApplied: true, freeShippingReason: globalFreeShipping.eligible ? globalFreeShippingReasonMessage(globalFreeShipping) : "Regra local por distância" } : option;
      });
      if (globalFreeShipping.eligible || carrierRule) { const cheapest: any = adjustedQuotes.filter(option => !option.isFixed).sort((a,b)=>a.price-b.price)[0]; if (cheapest) { cheapest.globalFreeShippingApplied = globalFreeShipping.eligible; cheapest.originalPrice = cheapest.price; cheapest.price = 0; cheapest.freeShippingApplied = true; cheapest.freeShippingReason = globalFreeShipping.eligible ? globalFreeShippingReasonMessage(globalFreeShipping) : "Regra por UF"; } }
      return { quotes: adjustedQuotes.map(option => ({ ...option, globalFreeShipping })), cutoffTime, isPastCutoff, restrictedCarriers: [], destinationLocation, distanceKm: calculatedDistanceKm, freeShipping: { localApplied: globalFreeShipping.eligible || !!localRule, carrierApplied: globalFreeShipping.eligible || !!carrierRule, globalApplied: globalFreeShipping.eligible, reason: globalFreeShippingReasonMessage(globalFreeShipping), pickupDiscount: localRule?.pickupDiscount ?? 0 } };
    }),
});

// ─────────────────────────────────────────────────────────────────────────────
// localRules router (CRUD de regras de entrega local por cidade)
// ─────────────────────────────────────────────────────────────────────────────

const localRulesRouter = router({
  list: adminProcedure.query(async () => {
    const db = await requireDb();
    const rules = await db.select().from(localDeliveryRules).orderBy(localDeliveryRules.neighborhood);
    return rules.map((r) => ({
      id: r.id,
      neighborhood: r.neighborhood,
      stateAbbr: r.stateAbbr,
      cepStart: r.cepStart,
      cepEnd: r.cepEnd,
      deliveryType: r.deliveryType,
      price: parseFloat(r.price as any),
      deliveryDays: r.deliveryDays,
      description: r.description,
      isActive: r.isActive,
    }));
  }),

  create: adminProcedure
    .input(
      z.object({
        neighborhood: z.string().min(2, "Bairro deve ter pelo menos 2 caracteres"),
        stateAbbr: z.string().length(2, "UF deve ter 2 caracteres"),
        // Aceita CEP com ou sem traço — limpeza feita no handler
        cepStart: z.string(),
        cepEnd: z.string(),
        deliveryType: z.enum(["moto", "carro"]),
        price: z.number().min(0, "Preço não pode ser negativo"),
        deliveryDays: z.number().int().min(0).default(1),
        description: z.string().optional(),
        isActive: z.boolean().default(true),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      // Limpar CEP de qualquer caractere não-numérico (traço, ponto, espaço, etc.)
      const cepStart = input.cepStart.replace(/\D/g, "");
      const cepEnd = input.cepEnd.replace(/\D/g, "");
      if (cepStart.length !== 8) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "CEP Inicial deve ter 8 dígitos" });
      }
      if (cepEnd.length !== 8) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "CEP Final deve ter 8 dígitos" });
      }
      if (cepStart > cepEnd) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "CEP Inicial deve ser menor ou igual ao CEP Final",
        });
      }
      const result = await db.insert(localDeliveryRules).values({
        neighborhood: input.neighborhood,
        stateAbbr: input.stateAbbr.toUpperCase(),
        cepStart,
        cepEnd,
        deliveryType: input.deliveryType,
        price: input.price.toFixed(2) as any,
        deliveryDays: input.deliveryDays,
        // Texto padrão só na criação, nunca sobrescreve na edição
        description: input.description || `Entrega Local - ${input.deliveryType === "moto" ? "Moto" : "Carro"}`,
        isActive: input.isActive,
      });
      return { id: (result as any).insertId, success: true };
    }),

  update: adminProcedure
    .input(
      z.object({
        id: z.number(),
        neighborhood: z.string().min(2).optional(),
        stateAbbr: z.string().length(2).optional(),
        // Aceita CEP com ou sem traço — limpeza feita no handler
        cepStart: z.string().optional(),
        cepEnd: z.string().optional(),
        deliveryType: z.enum(["moto", "carro"]).optional(),
        price: z.number().min(0).optional(),
        deliveryDays: z.number().int().min(0).optional(),
        // Aceita string vazia para limpar o campo (nullable)
        description: z.string().nullable().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const { id, ...rest } = input;
      // Limpar CEP de qualquer caractere não-numérico (traço, ponto, etc.)
      const cepStartClean = rest.cepStart ? rest.cepStart.replace(/\D/g, "") : undefined;
      const cepEndClean = rest.cepEnd ? rest.cepEnd.replace(/\D/g, "") : undefined;
      if (cepStartClean && cepStartClean.length !== 8) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "CEP Inicial deve ter 8 dígitos" });
      }
      if (cepEndClean && cepEndClean.length !== 8) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "CEP Final deve ter 8 dígitos" });
      }
      if (cepStartClean && cepEndClean && cepStartClean > cepEndClean) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "CEP Inicial deve ser menor ou igual ao CEP Final",
        });
      }
      const updateData: any = {};
      if (rest.neighborhood !== undefined) updateData.neighborhood = rest.neighborhood;
      if (rest.stateAbbr !== undefined) updateData.stateAbbr = rest.stateAbbr.toUpperCase();
      if (cepStartClean !== undefined) updateData.cepStart = cepStartClean;
      if (cepEndClean !== undefined) updateData.cepEnd = cepEndClean;
      if (rest.deliveryType !== undefined) updateData.deliveryType = rest.deliveryType;
      if (rest.price !== undefined) updateData.price = rest.price.toFixed(2);
      if (rest.deliveryDays !== undefined) updateData.deliveryDays = rest.deliveryDays;
      // description: atualiza sempre que presente (inclusive string vazia para limpar)
      if (rest.description !== undefined) updateData.description = rest.description === "" ? null : rest.description;
      if (rest.isActive !== undefined) updateData.isActive = rest.isActive;
      await db.update(localDeliveryRules).set(updateData).where(eq(localDeliveryRules.id, id));
      return { success: true };
    }),

  delete: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      await db.delete(localDeliveryRules).where(eq(localDeliveryRules.id, input.id));
      return { success: true };
    }),
});

// ─────────────────────────────────────────────────────────────────────────────
// shipments router (expedição / etiquetas)
// ─────────────────────────────────────────────────────────────────────────────

const shipmentsRouter = router({
  // Lista pedidos com status 'pronto_entrega' que ainda não têm expedição criada
  listPendingOrders: adminProcedure.query(async () => {
    const db = await requireDb();
    // Busca IDs de pedidos que já têm expedição
    const existingShipments = await db
      .select({ orderId: shipments.orderId })
      .from(shipments);
    const existingOrderIds = existingShipments
      .map((s: any) => s.orderId)
      .filter((id: any): id is number => id != null);
    // Busca pedidos prontos para entrega com dados do cliente (LEFT JOIN)
    const pendingOrders = await db
      .select({
        // Todos os campos do pedido
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        totalPrice: orders.totalPrice,
        guestEmail: orders.guestEmail,
        guestName: orders.guestName,
        deliveryFullName: orders.deliveryFullName,
        deliveryPhone: orders.deliveryPhone,
        deliveryStreet: orders.deliveryStreet,
        deliveryNumber: orders.deliveryNumber,
        deliveryComplement: orders.deliveryComplement,
        deliveryNeighborhood: orders.deliveryNeighborhood,
        deliveryCity: orders.deliveryCity,
        deliveryState: orders.deliveryState,
        deliveryZipCode: orders.deliveryZipCode,
        shippingZipCode: orders.shippingZipCode,
        shippingLabel: orders.shippingLabel,
        shippingPrice: orders.shippingPrice,
        shippingMethod: orders.shippingMethod,
        shippingCarrierId: orders.shippingCarrierId,
        customerId: orders.customerId,
        createdAt: orders.createdAt,
        // Dados do cliente com conta (JOIN)
        customerEmail: customerAccounts.email,
        customerCpfCnpj: customerAccounts.cpfCnpj,
        customerPhone: customerAccounts.phone,
      })
      .from(orders)
      .leftJoin(customerAccounts, eq(orders.customerId, customerAccounts.id))
      .where(eq(orders.status, "pronto_entrega"));
    // Filtra os que ainda não têm expedição e retorna com dados consolidados
    return pendingOrders
      .filter((o: any) => !existingOrderIds.includes(o.id))
      .map((o: any) => ({
        ...o,
        // E-mail: prioriza cliente com conta, depois convidado
        resolvedEmail: o.customerEmail || o.guestEmail || '',
        // CPF/CNPJ: só disponível para clientes com conta
        resolvedDocument: o.customerCpfCnpj || '',
        // Telefone: prioriza deliveryPhone, depois customerPhone
        resolvedPhone: o.deliveryPhone || o.customerPhone || '',
      }));
  }),

  list: adminProcedure
    .input(
      z.object({
        page: z.number().default(1),
        pageSize: z.number().default(20),
      })
    )
    .query(async ({ input }) => {
      const db = await requireDb();
      return db
        .select({
          ...getTableColumns(shipments),
          orderNumber: orders.orderNumber,
        })
        .from(shipments)
        .leftJoin(orders, eq(shipments.orderId, orders.id))
        .orderBy(shipments.createdAt)
        .limit(input.pageSize)
        .offset((input.page - 1) * input.pageSize);
    }),

  delete: adminProcedure
    .input(z.object({ id: z.number(), confirmed: z.literal(true) }))
    .mutation(async ({ input, ctx }) => {
      if ((ctx as any).adminUser?.role !== "superadmin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Apenas o Superadmin pode excluir expedições." });
      }

      const db = await requireDb();
      const [shipment] = await db
        .select({ id: shipments.id })
        .from(shipments)
        .where(eq(shipments.id, input.id))
        .limit(1);

      if (!shipment) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Expedição não encontrada." });
      }

      // Remove os eventos dependentes primeiro para não deixar rastros órfãos.
      await db.delete(trackingEvents).where(eq(trackingEvents.shipmentId, input.id));
      await db.delete(shipments).where(eq(shipments.id, input.id));

      return { success: true, shipmentId: input.id };
    }),

  create: adminProcedure
    .input(
      z.object({
        orderId: z.number(),
        serviceId: z.number(),
        serviceName: z.string(),
        companyName: z.string(),
        price: z.number(),
        estimatedDelivery: z.string().optional(),
        recipientName: z.string(),
        recipientPhone: z.string(),
        recipientEmail: z.string(),
        recipientDocument: z.string(),
        recipientAddress: z.string(),
        recipientNumber: z.string(),
        recipientComplement: z.string().optional(),
        recipientDistrict: z.string(),
        recipientCity: z.string(),
        recipientStateAbbr: z.string().max(2),
        recipientCep: z.string().regex(/^\d{8}$/),
        // products é opcional: se vier vazio ou ausente, buscamos automaticamente da tabela orderItems
        products: z.array(
          z.object({ name: z.string(), quantity: z.number(), unitaryValue: z.number() })
        ).optional(),
        weight: z.number(),
        height: z.number(),
        width: z.number(),
        length: z.number(),
        insuranceValue: z.number().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const s = await requireSettings();

      if (!s.originCep || !s.senderName) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Dados do remetente incompletos. Configure em Logística → Configurações.",
        });
      }

      // ── Resolução automática de produtos ─────────────────────────────────────
      // Se o frontend não enviou produtos (ou enviou array vazio), buscamos
      // automaticamente os itens do pedido na tabela orderItems.
      let resolvedProducts: Array<{ name: string; quantity: number; unitary_value: number }>;

      const inputProducts = input.products ?? [];
      if (inputProducts.length > 0) {
        // Frontend forneceu produtos explicitamente
        resolvedProducts = inputProducts.map((p) => ({
          name: p.name,
          quantity: p.quantity,
          unitary_value: p.unitaryValue,
        }));
      } else {
        // Buscar itens do pedido diretamente da tabela orderItems
        const dbItems = await db
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, input.orderId));

        if (dbItems.length > 0) {
          resolvedProducts = dbItems.map((item) => ({
            name: item.productName || "Material Gráfico",
            quantity: item.quantity,
            unitary_value: Number(item.priceAtOrder),
          }));
        } else {
          // Fallback: se não há itens no banco, usa o total do pedido como produto único
          const orderRows = await db
            .select({ totalPrice: orders.totalPrice, orderNumber: orders.orderNumber })
            .from(orders)
            .where(eq(orders.id, input.orderId))
            .limit(1);
          const orderRow = orderRows[0];
          resolvedProducts = [{
            name: `Pedido #${orderRow?.orderNumber ?? input.orderId}`,
            quantity: 1,
            unitary_value: Number(orderRow?.totalPrice ?? 0),
          }];
        }
      }

      // Garantir que sempre há ao menos 1 produto (exigência da API do Melhor Envio)
      if (resolvedProducts.length === 0) {
        resolvedProducts = [{ name: "Material Gráfico", quantity: 1, unitary_value: 0.01 }];
      }

      const cartItem: MeCartItem = {
        name: `Pedido #${input.orderId}`,
        service: input.serviceId,
        from: {
          name: s.senderName!,
          phone: s.senderPhone ?? "",
          email: s.email ?? "",
          document: s.senderDocument ?? "",
          address: s.senderAddress ?? "",
          number: s.senderNumber ?? "S/N",
          complement: s.senderComplement ?? "",
          district: s.senderDistrict ?? "",
          city: s.senderCity ?? "",
          country_id: "BR",
          postal_code: s.originCep,
          state_abbr: s.senderStateAbbr ?? "",
        },
        to: {
          name: input.recipientName,
          phone: input.recipientPhone,
          email: input.recipientEmail,
          document: input.recipientDocument,
          address: input.recipientAddress,
          number: input.recipientNumber,
          complement: input.recipientComplement ?? "",
          district: input.recipientDistrict,
          city: input.recipientCity,
          country_id: "BR",
          postal_code: input.recipientCep,
          state_abbr: input.recipientStateAbbr,
        },
        products: resolvedProducts,
        volumes: [
          {
            height: input.height,
            width: input.width,
            length: input.length,
            weight: input.weight,
          },
        ],
        options: {
          insurance_value: input.insuranceValue ?? 0,
          receipt: false,
          own_hand: false,
        },
      };

      const cartResponse = await addToCart(s.accessToken!, MELHOR_ENVIO_SANDBOX, cartItem);

      const [inserted] = await db.insert(shipments).values({
        orderId: input.orderId,
        meOrderId: cartResponse.id,
        serviceId: input.serviceId,
        serviceName: input.serviceName,
        companyName: input.companyName,
        price: String(input.price),
        estimatedDelivery: input.estimatedDelivery ?? null,
        status: "cart",
      });

      return {
        success: true,
        meOrderId: cartResponse.id,
        shipmentId: (inserted as any).insertId,
      };
    }),

  checkout: adminProcedure
    .input(z.object({ shipmentId: z.number() }))
        .mutation(async ({ input }) => {
      const db = await requireDb();
      const s = await requireSettings();
      const rows = await db
        .select()
        .from(shipments)
        .where(eq(shipments.id, input.shipmentId))
        .limit(1);
      if (!rows.length) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Expedição não encontrada." });
      }
      const shipment = rows[0];
      if (!shipment.meOrderId) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Esta expedição não tem um pedido no Melhor Envio.",
        });
      }
      const checkoutResult = await checkoutShipment(s.accessToken!, MELHOR_ENVIO_SANDBOX, [
        shipment.meOrderId,
      ]);

      // Captura o trackingCode retornado pelo checkout
      const paidOrder = checkoutResult.purchase?.orders?.find(
        (o: any) => o.id === shipment.meOrderId
      );
      const trackingCode = paidOrder?.tracking ?? paidOrder?.self_tracking ?? null;

      // Tenta capturar a URL da etiqueta com até 3 tentativas (a ME pode demorar alguns segundos para gerar)
      let labelUrl: string | null = paidOrder?.print_url ?? null;
      if (!labelUrl) {
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            if (attempt > 1) {
              // Aguarda 2s entre tentativas
              await new Promise((resolve) => setTimeout(resolve, 2000));
            }
            const printResult = await printLabel(s.accessToken!, MELHOR_ENVIO_SANDBOX, [shipment.meOrderId]);
            if (printResult.url) {
              labelUrl = printResult.url;
              break;
            }
          } catch {
            // Continua tentando
          }
        }
      }

      await db
        .update(shipments)
        .set({
          status: "paid",
          labelUrl,
          ...(trackingCode ? { trackingCode } : {}),
        })
        .where(eq(shipments.id, input.shipmentId));

      return {
        success: true,
        labelUrl,
        trackingCode,
        purchaseId: checkoutResult.purchase?.id,
        meStatus: checkoutResult.purchase?.status,
      };
    }),

  getLabel: adminProcedure
    .input(z.object({ shipmentId: z.number() }))
        .query(async ({ input }) => {
      const db = await requireDb();
      const s = await requireSettings();
      const rows = await db
        .select()
        .from(shipments)
        .where(eq(shipments.id, input.shipmentId))
        .limit(1);
      if (!rows.length) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Expedição não encontrada." });
      }
      const shipment = rows[0];
      if (!shipment.meOrderId) return { labelUrl: null };
      if (shipment.labelUrl) return { labelUrl: shipment.labelUrl };
      try {
        const printResult = await printLabel(s.accessToken!, MELHOR_ENVIO_SANDBOX, [shipment.meOrderId]);
        await db
          .update(shipments)
          .set({ labelUrl: printResult.url })
          .where(eq(shipments.id, input.shipmentId));
        return { labelUrl: printResult.url };
      } catch {
        return { labelUrl: null };
      }
    }),
});

// ─────────────────────────────────────────────────────────────────────────────
// tracking router
// ─────────────────────────────────────────────────────────────────────────────

const trackingRouter = router({
  track: adminProcedure
    .input(z.object({ trackingCode: z.string() }))
    .query(async ({ input }) => {
      const s = await requireSettings();
      return trackShipment(s.accessToken!, MELHOR_ENVIO_SANDBOX, input.trackingCode);
    }),
});

// ─────────────────────────────────────────────────────────────────────────────
// Root logistics router
// ─────────────────────────────────────────────────────────────────────────────

export const logisticsRouter = router({
  settings: settingsRouter,
  carriers: carriersRouter,
  shipping: shippingRouter,
  shipments: shipmentsRouter,
  tracking: trackingRouter,
  localRules: localRulesRouter,
});
