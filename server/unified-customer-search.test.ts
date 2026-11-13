import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd());
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("busca unificada de clientes", () => {
  it("pesquisa CPF/CNPJ normalizado em todas as origens do autocomplete", () => {
    const source = read("server/quotationsRouter.ts");
    expect(source).toContain("REPLACE(REPLACE(REPLACE(REPLACE(TRIM(${clients.cpfCnpj})");
    expect(source).toContain("REPLACE(REPLACE(REPLACE(REPLACE(TRIM(${customerAccounts.cpfCnpj})");
    expect(source).toContain("orderBy(clients.name)");
    expect(source).toContain("orderBy(customerAccounts.firstName, customerAccounts.lastName)");
  });

  it("mantém o autocomplete nativo desativado no orçamento e na venda rápida", () => {
    expect(read("client/src/pages/admin/AdminQuotationForm.tsx")).toContain('autoComplete="new-password"');
    expect(read("client/src/pages/admin/AdminQuotationForm.tsx")).toContain("Buscar cliente por nome, CPF/CNPJ ou e-mail");
    expect(read("client/src/pages/seller/SellerSales.tsx")).toContain('name="seller-customer-system-lookup"');
    expect(read("client/src/pages/seller/SellerSales.tsx")).toContain("trpc.quotations.searchClients.useQuery");
  });

  it("permite pesquisar por documento também na tabela consolidada de Clientes", () => {
    const source = read("client/src/pages/admin/ClientsManager.tsx");
    expect(source).toContain("normalizeCustomerDocument(c.cpfCnpj)");
    expect(source).toContain("Buscar por nome, CPF/CNPJ ou e-mail...");
    expect(read("server/routers-crm.ts")).toContain("search: z.string().optional()");
    expect(read("server/db-crm.ts")).toContain("search?: string;");
  });
});
