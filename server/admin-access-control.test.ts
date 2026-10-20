import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("controle de acesso administrativo", () => {
  it("não expõe vendedores nas listagens de backoffice", () => {
    const source = read("server/routers-admin-auth.ts");
    expect(source).toContain('a.role !== "seller"');
    expect(source).toContain("requireBackofficeAccess(ctx)");
  });

  it("reserva a exclusão de Superadmin ao ID principal", () => {
    const source = read("server/routers-admin-auth.ts");
    expect(source).toContain("adminUser.adminId !== 1");
    expect(source).toContain("Somente o Superadmin principal (ID 1) pode excluir um Superadmin.");
  });

  it("usa a tela unificada e redireciona a rota legada de usuários", () => {
    const source = read("client/src/App.tsx");
    expect(source).toContain('{ path: "/admin/administradores", component: AdminUsuarios }');
    expect(source).toContain('{ path: "/admin/usuarios", component: AdminUsersRedirect }');
    expect(source).toContain('setLocation("/admin/administradores", { replace: true })');
  });

  it("limita a lista da expedição a perfis de produção", () => {
    const source = read("server/expeditionRouter.ts");
    expect(source).toContain('eq(adminAccounts.role, "production"), eq(adminAccounts.accountScope, "operator")');
    expect(source).toContain('eq(adminAccounts.role, "production"), eq(adminAccounts.accountScope, "operator"), eq(adminAccounts.status, "active")');
  });

  it("não permite criar ou editar produção pelo formulário de administradores", () => {
    const page = read("client/src/pages/admin/AdminUsuarios.tsx");
    const router = read("server/routers-admin-auth.ts");
    expect(page).not.toContain('<SelectItem value="production">');
    expect(router).toContain('where: eq(adminAccounts.accountScope, "administrator")');
    expect(router).toContain('role: z.enum(["superadmin", "admin"]).default("admin")');
  });

  it("mantém produção somente na linha de produção e logística operacional", () => {
    const app = read("client/src/App.tsx");
    const layout = read("client/src/components/AdminLayout.tsx");
    expect(app).toContain('adminUser.role === "production"');
    expect(app).toContain('window.location.replace("/admin/pre-impressao")');
    expect(layout).toContain('production: ["LINHA_PRODUCAO", "LOGISTICA"]');
    expect(layout).toContain("productionAllowedHrefs");
  });
});
