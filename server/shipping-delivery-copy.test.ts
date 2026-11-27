import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getShippingPresentation } from "../client/src/lib/shipping-option-presentation";

const productDetailPath = resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx");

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
});
