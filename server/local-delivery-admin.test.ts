import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const adminForm = readFileSync(new URL("../client/src/pages/admin/AdminNewProduct.tsx", import.meta.url), "utf8");
const logisticsTab = readFileSync(new URL("../client/src/components/products/ProductLogisticsTab.tsx", import.meta.url), "utf8");
const logisticsSettings = readFileSync(new URL("../client/src/pages/admin/CorreiosSettings.tsx", import.meta.url), "utf8");
const routers = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
const logisticsRouter = readFileSync(new URL("./routers-logistics.ts", import.meta.url), "utf8");

describe("local delivery mode administration", () => {
  it("exposes the selector in create and edit logistics forms", () => {
    expect(adminForm).toContain("create-local-delivery-mode");
    expect(adminForm).toContain("Somente Carro (Restringir Moto)");
    expect(adminForm).toContain("Peso Máximo Moto (kg)");
    expect(adminForm).toContain("Máx. de Itens no Carrinho");
    expect(logisticsTab).toContain("local-delivery-mode");
    expect(logisticsTab).toContain("allowMotoExpress");
    expect(logisticsTab).toContain("motoMaxWeightKg");
    expect(logisticsTab).toContain("motoMaxCartItems");
  });

  it("accepts and persists allowMotoExpress in both product mutations", () => {
    expect(routers).toContain("allowMotoExpress: z.boolean().optional()");
    expect(routers).toContain("allowMotoExpress: input.allowMotoExpress ?? true");
    expect(routers).toContain("updateData.allowMotoExpress = input.allowMotoExpress");
    expect(routers).toContain("motoMaxWeightKg: z.number().positive().optional()");
    expect(routers).toContain("motoMaxCartItems: z.number().int().positive().optional()");
    expect(routers).toContain("updateData.motoMaxWeightKg = input.motoMaxWeightKg");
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
});
