import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const appSource = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");
const detailSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");

describe("impressão de OS na Central do Vendedor", () => {
  it("registra uma rota de impressão dentro do escopo autenticado do vendedor", () => {
    expect(appSource).toContain('<Route path="/vendedor/os/:id" component={AdminOSPrint} />');
  });

  it("mostra a ação de impressão no detalhe compartilhado quando sellerMode está ativo", () => {
    expect(detailSource).toContain("sellerMode && <Button size=\"sm\"");
    expect(detailSource).toContain('setLocation(`/vendedor/os/${o.id}`)');
    expect(detailSource).toContain("Imprimir OS");
  });
});
