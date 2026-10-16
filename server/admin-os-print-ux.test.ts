import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOSPrint.tsx"), "utf8");

describe("impressão de ordem de serviço", () => {
  it("padroniza retorno e impressão na identidade rosa", () => {
    expect(source).toContain('className="text-pink-700 hover:bg-pink-50 hover:text-pink-800"');
    expect(source).toContain('className="border-pink-200 text-pink-700 hover:bg-pink-50"');
    expect(source).toContain('className="bg-pink-600 hover:bg-pink-700"');
  });

  it("expõe carregamento, retorno e formatos de impressão de forma acessível", () => {
    expect(source).toContain('aria-label="Carregando ordem de serviço"');
    expect(source).toContain('aria-pressed={printMode === m}');
    expect(source).toContain('aria-label={`Formato de impressão ${m === "a4" ? "A4" : "térmica 80 milímetros"}`}');
    expect(source).toContain('type="button"');
  });

  it("mantém a impressão baseada na quantidade real de itens", () => {
    expect(source).toContain('items.map((item: any, i: number) => {');
    expect(source).not.toContain('Item 1 de 2');
  });

  it("mantém somente a logo com o CNPJ abaixo e notas internas legíveis", () => {
    expect(source).toContain('CNPJ: 34.528.399/0001-08');
    expect(source).not.toContain('lineHeight: 1.1 }}>{company.tradeName}</div>');
    expect(source).toContain('height: "58px"');
    expect(source).toContain('aria-label="Área para notas internas manuscritas"');
    expect(source).toContain('justifyContent: "space-between"');
  });

  it("reutiliza a mesma impressão para a rota autenticada do vendedor", () => {
    expect(source).toContain('useRoute("/vendedor/os/:id")');
    expect(source).toContain("trpc.sellers.seller.orderDetail.useQuery");
    expect(source).toContain('isSellerPrintRoute ? `/vendedor/pedidos/${orderId}`');
  });

  it("destaca o vendedor, separa o cabeçalho e evita duplicar a retirada", () => {
    expect(source).toContain('borderTop: `1px solid ${border}`');
    expect(source).toContain('paddingTop: "5px", width: "100%", fontSize: "10px", fontWeight: 700');
    expect(source).not.toContain('padding: "12px 18px",\n              borderRight: `1px solid ${border}`');
    expect(source).toContain('<span>{getCompanyAddressLine(company)}<br />{getCompanyLocationLine(company)}</span>');
    expect(source).not.toContain('<strong>Retirar na Loja</strong><br />');
  });
});
