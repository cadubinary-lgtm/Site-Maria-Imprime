import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const adminLayoutSource = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");
const quotationFormSource = readFileSync(resolve(root, "client/src/pages/admin/AdminQuotationForm.tsx"), "utf8");
const newProductSource = readFileSync(resolve(root, "client/src/pages/admin/AdminNewProduct.tsx"), "utf8");

describe("rolagem dos formulários administrativos longos", () => {
  it("mantém o conteúdo principal do painel em um contêiner verticalmente rolável", () => {
    expect(adminLayoutSource).toContain('className="flex-1 min-h-0 overflow-y-scroll overscroll-contain bg-white"');
  });

  it("fornece rolagem própria ao Novo Orçamento fora do layout administrativo", () => {
    expect(quotationFormSource).toContain('admin-visual-system ${isSellerMode ?');
    expect(quotationFormSource).toContain('h-screen overflow-y-scroll overscroll-contain');
  });

  it("mantém Novo Produto com altura mínima compatível com o contêiner rolável do painel", () => {
    expect(newProductSource).toContain('admin-visual-system min-h-full space-y-4 xl:space-y-5');
  });

  it("posiciona o responsável pela emissão antes da busca de cliente", () => {
    const responsibleIndex = quotationFormSource.indexOf("Responsável pela emissão — definido antes da seleção do cliente");
    const clientSearchIndex = quotationFormSource.indexOf("Buscar cliente por nome, e-mail ou telefone...");

    expect(responsibleIndex).toBeGreaterThan(-1);
    expect(clientSearchIndex).toBeGreaterThan(-1);
    expect(responsibleIndex).toBeLessThan(clientSearchIndex);
  });

  it("posiciona as condições antes do total e das ações financeiras", () => {
    const conditionsIndex = quotationFormSource.indexOf("Resumo das condições — antes do fechamento financeiro");
    const totalIndex = quotationFormSource.indexOf("{hasManualTotal ? \"TOTAL AJUSTADO\" : \"TOTAL\"}");
    const actionsIndex = quotationFormSource.indexOf("Salvar e Enviar");

    expect(conditionsIndex).toBeGreaterThan(-1);
    expect(totalIndex).toBeGreaterThan(conditionsIndex);
    expect(actionsIndex).toBeGreaterThan(totalIndex);
  });

  it("mantém o modal de produtos compacto e responsivo", () => {
    expect(quotationFormSource).toContain('w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)]');
    expect(quotationFormSource).toContain('sm:max-w-[50vw]');
    expect(quotationFormSource).toContain('aria-label="Filtrar produtos por segmento"');
    expect(quotationFormSource).toContain('id="quotation-product-search"');
  });
});
