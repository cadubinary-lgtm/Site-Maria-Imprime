import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const form = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminQuotationForm.tsx"), "utf8");
const router = readFileSync(resolve(process.cwd(), "server/quotationsRouter.ts"), "utf8");
const selector = readFileSync(resolve(process.cwd(), "client/src/components/products/ProductionDeadlineSelector.tsx"), "utf8");

describe("prazo de produção por item em orçamentos", () => {
  it("reutiliza as opções ativas de prazo cadastradas por produto", () => {
    expect(router).toContain("getDeliveryOptionsByProduct(input.productId)");
    expect(router).toContain("deliveryOptions");
    expect(form).toContain("ProductionDeadlineSelector");
    expect(form).toContain("quotation-production-deadline-${idx}");
  });

  it("aplica o adicional do prazo ao cálculo conforme o tipo de cobrança", () => {
    expect(form).toContain("deliverySurcharge");
    expect(form).toContain("pricePerM2 += deliverySurcharge");
    expect(form).toContain("unitPrice += deliverySurcharge");
  });

  it("mostra o prazo no resumo e sincroniza o maior prazo no orçamento", () => {
    expect(form).toContain('productionDeadline: "Prazo"');
    expect(form).toContain("productionDeadlineName");
    expect(form).toContain("setProductionDeadline(Math.max(...deadlines))");
  });

  it("mantém os textos de prazo e os adicionais visíveis no seletor", () => {
    expect(selector).toContain("Mesmo dia");
    expect(selector).toContain("24 horas");
    expect(selector).toContain("dias úteis");
    expect(selector).toContain("pricePerM2");
  });
});
