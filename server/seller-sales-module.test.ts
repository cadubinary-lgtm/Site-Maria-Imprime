import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const page = readFileSync(resolve(root, "client/src/pages/seller/SellerSales.tsx"), "utf8");
const layout = readFileSync(resolve(root, "client/src/components/seller/SellerLayout.tsx"), "utf8");
const router = readFileSync(resolve(root, "server/sellersRouter.ts"), "utf8");
const finance = readFileSync(resolve(root, "server/routers-financeiro.ts"), "utf8");
const financePage = readFileSync(resolve(root, "client/src/pages/admin/FinanceiroContasReceber.tsx"), "utf8");
const schema = readFileSync(resolve(root, "drizzle/schema.ts"), "utf8");
const app = readFileSync(resolve(root, "client/src/App.tsx"), "utf8");

describe("Central de Vendas", () => {
  it("oferece catálogo, associação e cadastro rápido de cliente", () => {
    expect(page).toContain("Catálogo rápido");
    expect(page).toContain("Segmentos");
    expect(page).toContain("productSegments.getAllSegments.useQuery");
    expect(page).toContain("productSegments.getProductsBySegment.useQuery");
    expect(page).toContain("Buscar produto no catálogo");
    expect(page).toContain("Associar Cliente");
    expect(page).toContain("Cadastrar Cliente");
    expect(page).toContain("sellers.seller.createClient");
    expect(layout).toContain('href: "/vendedor/vendas"');
    expect(app).toContain('path="/vendedor/vendas"');
  });

  it("mantém configuração reativa e fecha venda com plano integral ou sinal", () => {
    expect(page).toContain("trpc.variations.getByProduct.useQuery");
    expect(page).toContain("getProductPaymentPrices");
    expect(page).toContain("const rawArea = number(width) * number(height)");
    expect(page).toContain("trpc.attributes.getProductAttributes.useQuery");
    expect(page).toContain("getProductionDeadlineSurcharge");
    expect(page).toContain("requiredVariationsComplete");
    expect(page).toContain("requiredAttributesComplete");
    expect(page).toContain("totalPrice: unitPrice * quantity");
    expect(page).toContain("Configure como na loja online e avance etapa por etapa.");
    expect(page).toContain('details open={openStep === "variations"}');
    expect(page).toContain("confirmMeasures");
    expect(page).toContain("confirmFile");
    expect(page).toContain("Confirmar medidas e avançar");
    expect(page).toContain("Confirmar arquivo e avançar");
    expect(page).toContain("Medidas (metros)");
    expect(page).toContain("Enviar Arquivo");
    expect(page).toContain("Prazo de produção");
    expect(page).toContain("Opções de Entrega");
    expect(page).toContain("useChunkedUpload");
    expect(page).toContain("xl:grid-cols-[220px_minmax(520px,2.25fr)_minmax(360px,0.9fr)_300px]");
    expect(page).toContain("configurationComplete");
    expect(page).toContain("<ListFilter className=\"h-4 w-4 text-pink-600\" />Variações do produto");
    expect(page).toContain('paymentPlan === "sinal_50"');
    expect(page).toContain("Sinal de 50%");
    expect(router).toContain('paymentPlan: z.enum(["integral", "sinal_50"]).default("integral")');
    expect(router).toContain('status: input.paymentPlan === "sinal_50" ? "aguardando_pagamento" : "analisando"');
  });

  it("registra valores financeiros e libera a produção somente após a baixa do sinal", () => {
    expect(schema).toContain('paymentPlan: varchar("payment_plan"');
    expect(schema).toContain('amountPaid: decimal("amount_paid"');
    expect(schema).toContain('amountDue: decimal("amount_due"');
    expect(finance).toContain("confirmarSinal");
    expect(finance).toContain('status: "analisando"');
    expect(finance).toContain("Sinal de 50% confirmado pelo financeiro");
    expect(finance).toContain("Confirme primeiro o recebimento do sinal de 50%.");
    expect(financePage).toContain("confirmarSinal");
    expect(financePage).toContain("Confirmar sinal");
  });

  it("reutiliza a logística pública por CEP, peso, dimensões e transportadoras", () => {
    expect(page).toContain("trpc.logistics.shipping.calculate.useMutation");
    expect(page).toContain("viacep.com.br/ws/");
    expect(page).toContain("calculateDeliveryByCep");
    expect(page).toContain("shippingParams");
    expect(page).toContain("Retirar na Loja");
    expect(page).toContain("Previsão: até");
    expect(page).toContain("Peso total considerado no frete");
    expect(page).toContain("bg-slate-50 hover:bg-slate-100");
    expect(page).toContain("transition-colors");
  });
});
