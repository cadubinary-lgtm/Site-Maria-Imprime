import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const adminForm = readFileSync(new URL("../client/src/pages/admin/AdminNewProduct.tsx", import.meta.url), "utf8");
const logisticsTab = readFileSync(new URL("../client/src/components/products/ProductLogisticsTab.tsx", import.meta.url), "utf8");
const logisticsSettings = readFileSync(new URL("../client/src/pages/admin/CorreiosSettings.tsx", import.meta.url), "utf8");
const routers = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
const logisticsRouter = readFileSync(new URL("./routers-logistics.ts", import.meta.url), "utf8");
const schema = readFileSync(new URL("../drizzle/schema.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../drizzle/0119_product_moto_limits_in_meters.sql", import.meta.url), "utf8");

describe("local delivery mode administration", () => {
  it("exposes the selector in create and edit logistics forms", () => {
    expect(adminForm).toContain("create-local-delivery-mode");
    expect(adminForm).toContain("Somente Carro (Restringir Moto)");
    expect(adminForm).toContain("Peso Máximo Moto (kg)");
    expect(adminForm).toContain("Peso Máximo Carro (kg)");
    expect(adminForm).toContain("Máx. de Itens no Carrinho");
    expect(logisticsTab).toContain("local-delivery-mode");
    expect(logisticsTab).toContain("allowMotoExpress");
    expect(logisticsTab).toContain("motoMaxWeightKg");
    expect(logisticsTab).toContain("motoMaxCartItems");
    expect(logisticsTab).toContain("Peso Máximo Carro (kg)");
    expect(adminForm).toContain("Largura Máxima Moto (m)");
    expect(adminForm).toContain("Altura Máxima Moto (m)");
    expect(adminForm).toContain("isMeasureBased");
    expect(adminForm).not.toContain("Comprimento Máximo Moto (m)");
    expect(logisticsTab).toContain("Largura Máxima Moto (m)");
    expect(logisticsTab).toContain("isMeasureBased");
    expect(logisticsTab).not.toContain("Comprimento Máximo Moto (m)");
    expect(logisticsTab).toContain('min="0"');
    expect(logisticsTab).toContain("id === 'moto-max-cart-items' ? '1'");
  });

  it("accepts and persists allowMotoExpress in both product mutations", () => {
    expect(routers).toContain("allowMotoExpress: z.boolean().optional()");
    expect(routers).toContain("allowMotoExpress: input.allowMotoExpress ?? true");
    expect(routers).toContain("updateData.allowMotoExpress = input.allowMotoExpress");
    expect(routers).toContain("motoMaxWeightKg: z.number().nonnegative().optional()");
    expect(routers).toContain("motoMaxWidthM: z.number().nonnegative().optional()");
    expect(routers).toContain("motoMaxHeightM: z.number().nonnegative().optional()");
    expect(routers).toContain("motoMaxLengthM: z.number().nonnegative().optional()");
    expect(routers).toContain("motoMaxCartItems: z.number().int().nonnegative().optional()");
    expect(routers).toContain("updateData.motoMaxWeightKg = input.motoMaxWeightKg");
    expect(routers).toContain("carMaxWeightKg: z.number().nonnegative().optional()");
    expect(routers).toContain("carMaxWeightKg: input.carMaxWeightKg ?? 0");
    expect(routers).toContain("updateData.carMaxWeightKg = input.carMaxWeightKg");
  });

  it("exposes editable global Moto limits and saves them with safe defaults", () => {
    expect(logisticsSettings).toContain("Limites para Entrega de Moto");
    expect(logisticsSettings).toContain("motoMaxWeightKg");
    expect(logisticsSettings).toContain("motoMaxWidthCm");
    expect(logisticsSettings).toContain("motoMaxHeightCm");
    expect(logisticsSettings).toContain("motoMaxLengthCm");
    expect(logisticsSettings).toContain("motoMaxCartItems");
    expect(logisticsRouter).toContain("getMotoLimits: publicProcedure");
    expect(logisticsRouter).toContain("DEFAULT_MOTO_LIMITS");
    expect(logisticsRouter).toContain("input.itemCount > motoLimits.maxCartItems");
  });

  it("apresenta limites globais em metros sem alterar a unidade interna do router", () => {
    expect(logisticsSettings).toContain("Atenção: Os valores abaixo servem apenas como padrão geral (fallback)");
    expect(logisticsSettings).toContain("Largura máxima permitida (m)");
    expect(logisticsSettings).toContain("Altura máxima permitida (m)");
    expect(logisticsSettings).toContain("Comprimento máximo permitido (m)");
    expect(logisticsSettings).toContain("Number((settings as any).motoMaxWidthCm ?? 100) / 100");
    expect(logisticsSettings).toContain("(Number(form.motoMaxWidthCm) || 1) * 100");
  });

  it("stores product dimensions in meters and migrates legacy centimeter values", () => {
    expect(schema).toContain('motoMaxWidthM: decimal("motoMaxWidthM"');
    expect(schema).toContain('motoMaxHeightM: decimal("motoMaxHeightM"');
    expect(schema).toContain('motoMaxLengthM: decimal("motoMaxLengthM"');
    expect(migration).toContain("CHANGE COLUMN `motoMaxWidthCm` `motoMaxWidthM`");
    expect(migration).toContain("`motoMaxWidthM` = `motoMaxWidthM` / 100");
    expect(routers).toContain("motoMaxWidthM: z.number().nonnegative().optional()");
  });

  it("propagates the Carro limit to schema, product queries and logistics drafts", () => {
    expect(schema).toContain('carMaxWeightKg: decimal("carMaxWeightKg"');
    expect(logisticsTab).toContain("carMaxWeightKg");
    expect(adminForm).toContain("carMaxWeightKg");
    expect(readFileSync(new URL("../server/db.ts", import.meta.url), "utf8")).toContain("p.carMaxWeightKg");
    expect(readFileSync(new URL("../client/src/lib/product-logistics-autosave.ts", import.meta.url), "utf8")).toContain("carMaxWeightKg");
  });
});
