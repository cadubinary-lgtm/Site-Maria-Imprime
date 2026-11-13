import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd());
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("busca unificada de clientes", () => {
  it("pesquisa CPF/CNPJ normalizado somente na fonte oficial de clientes ativos", () => {
    const source = read("server/quotationsRouter.ts");
    const searchProcedure = source.slice(source.indexOf("searchClients:"));
    expect(searchProcedure).toContain("getOperationalCrmDashboard");
    expect(searchProcedure).toContain("isActive: true");
    expect(searchProcedure).toContain("search: input.search");
    expect(searchProcedure).not.toContain("customerAccounts");
    expect(searchProcedure).not.toContain("users");
    const crmSource = read("server/db-crm.ts");
    expect(crmSource).toContain("LOWER(${clients.name}) LIKE");
    expect(crmSource).toContain("LOWER(CONCAT(COALESCE(${customerAccounts.firstName}");
    expect(crmSource).toContain("eq(customerAccounts.status, isActive ? \"active\" : \"inactive\")");
  });

  it("mantém o autocomplete nativo desativado no orçamento e na venda rápida", () => {
    expect(read("client/src/pages/admin/AdminQuotationForm.tsx")).toContain('type="search"');
    expect(read("client/src/pages/admin/AdminQuotationForm.tsx")).toContain('name="filtro_busca_interna_xyz"');
    expect(read("client/src/pages/admin/AdminQuotationForm.tsx")).toContain('autoComplete="off"');
    expect(read("client/src/pages/admin/AdminQuotationForm.tsx")).toContain("readOnly={!clientSearchReady}");
    expect(read("client/src/pages/admin/AdminQuotationForm.tsx")).not.toMatch(/<form[^>]*autoComplete={[^}]*true/i);
    expect(read("client/src/pages/admin/AdminQuotationForm.tsx")).toContain("Buscar cliente por nome, CPF/CNPJ ou e-mail");
    expect(read("client/src/pages/seller/SellerSales.tsx")).toContain('name="filtro_busca_interna_xyz_vendedor"');
    expect(read("client/src/pages/seller/SellerSales.tsx")).toContain('autoComplete="off"');
    expect(read("client/src/pages/seller/SellerSales.tsx")).not.toMatch(/<form[^>]*autoComplete={[^}]*true/i);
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
