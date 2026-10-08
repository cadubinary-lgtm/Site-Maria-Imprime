import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const appSource = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const detailSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const printSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOSPrint.tsx"), "utf8");

describe("impressão de OS na Central do Vendedor", () => {
  it("registra uma rota de impressão dentro do escopo autenticado do vendedor", () => {
    expect(appSource).toContain('<Route path="/vendedor/os/:id" component={AdminOSPrint} />');
  });

  it("mostra a ação de impressão no detalhe compartilhado quando sellerMode está ativo", () => {
    expect(detailSource).toContain("sellerMode && <Button size=\"sm\"");
    expect(detailSource).toContain('setLocation(`/vendedor/os/${o.id}`)');
    expect(detailSource).toContain("Imprimir OS");
  });

  it("exibe vendedor, parcelas e modalidade no resumo financeiro sem alterar a composição da OS", () => {
    expect(printSource).toContain("sellerDisplayName");
    expect(printSource).toContain("Vendedor:");
    expect(printSource).toContain('o.sellerName || o.salesOwnerName || "Venda Direta (Site)"');
    expect(printSource).toContain("Parcela 1 · Sinal");
    expect(printSource).toContain("Parcela 2 · Entrega");
    expect(printSource).toContain("Pagamento na Retirada");
    expect(printSource).toContain('const sellerReceivedLabel = "Recebido pelo vendedor"');
    expect(printSource).toContain("sellerReceivedLabel");
    expect(printSource).toContain("formatSpecValue");
    expect(printSource).toContain("formatDimensions");
    expect(printSource).toContain("isProductSpecification");
    expect(printSource).toContain("Retirar na Loja");
    expect(printSource).toContain("getCompanyAddressLine(company)");
    expect(printSource).toContain("shippingLabel");
    expect(printSource).toContain("shippingEstimatedDays");
    expect(printSource).not.toContain('>Prazo: {o.shippingEstimatedDays} dias úteis<');
    expect(printSource).not.toContain("salesOwnerLabel");
    expect(printSource).toContain("!isSellerPrintRoute");
    expect(printSource).toContain("paymentInstallments");
  });

  it("exibe o vendedor responsável no detalhe administrativo com fallback de venda direta", () => {
    expect(detailSource).toContain("Vendedor Responsável");
    expect(detailSource).toContain('o.sellerName || o.salesOwnerName || "Venda Direta (Site)"');
  });
});
