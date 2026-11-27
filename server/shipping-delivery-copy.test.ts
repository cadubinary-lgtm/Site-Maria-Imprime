import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getShippingPresentation } from "../client/src/lib/shipping-option-presentation";

const productDetailPath = resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx");
const logisticsPath = resolve(process.cwd(), "server/routers-logistics.ts");

describe("redação dos prazos de entrega", () => {
  it("mantém hoje e amanhã somente para a entrega local", () => {
    const localOption = { name: "Entrega Local - Moto", fixedType: "local", deliveryDays: 0 };

    expect(getShippingPresentation(localOption, 0).deadline).toBe("Receba Hoje");
    expect(getShippingPresentation(localOption, 1).deadline).toBe("Receba Amanhã");
  });

  it("apresenta a transportadora como previsão estimada, sem promessa de recebimento", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const deadlineText = presentation.deadline;");
    expect(source).toContain("Previsão estimada após a confirmação da produção, sujeita à operação da transportadora.");
    expect(source).not.toContain("return `Receba em ${totalDays} dias úteis`");
  });

  it("compacta serviço, transportadora e previsão em uma linha com preço abaixo", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const shippingServiceLabel = presentation.title;");
    expect(source).toContain("const presentation = getShippingPresentation(opt, productionDays);");
    expect(source).toContain("{shippingServiceLabel}{deadlineText ? ` — ${deadlineText}` : ''}");
    expect(source).toContain("text-sm font-bold flex-shrink-0");
  });

  it("preserva zero explícito nas duas rotas de entrega local", () => {
    const source = readFileSync(logisticsPath, "utf8");

    expect(source).toContain("const adjustedDays = baseDays === 0 ? 0 : (isPastCutoff ? baseDays + 1 : baseDays);");
    expect(source).toContain("const adjustedDays = distance.band.deliveryDays === 0");
    expect(source).not.toContain("Math.max(1, rule.deliveryDays)");
  });
});
