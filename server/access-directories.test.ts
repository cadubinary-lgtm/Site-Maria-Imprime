import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

describe("diretórios de acesso por responsabilidade", () => {
  it("mantém Gestão de Acessos com Operadores e remove Usuários do menu", () => {
    const layout = read("client/src/components/AdminLayout.tsx");
    expect(layout).toContain('label: "GESTÃO DE ACESSOS"');
    expect(layout).toContain('{ label: "Operador Admin", href: "/admin/operadores" }');
    expect(layout).toContain('{ label: "Operador Mobile", href: "/admin/operadores-mobile" }');
    expect(layout).not.toContain('{ label: "Usuários", href: "/admin/usuarios" }');
  });

  it("registra uma rota e uma página visual própria para Operadores", () => {
    const app = read("client/src/App.tsx");
    const operators = read("client/src/pages/admin/AdminOperadores.tsx");
    const mobileOperators = read("client/src/pages/admin/AdminOperadoresMobile.tsx");
    expect(app).toContain('import AdminOperadores from "./pages/admin/AdminOperadores";');
    expect(app).toContain('{ path: "/admin/operadores", component: AdminOperadores }');
    expect(operators).toContain('listAdminOperatorsWithPermissions.useQuery');
    expect(mobileOperators).toContain('trpc.expedition.listMobileOperators.useQuery');
    expect(operators).toContain("Novo Operador");
    expect(operators).toContain("PasswordVisibilityField");
    expect(operators).toContain("handleCreateOperator");
    expect(operators).toContain("Preencha os campos obrigatórios:");
    expect(operators).not.toContain('<SelectItem value="superadmin">');
    expect(operators).toContain('<SelectItem value="admin">');
    expect(operators).toContain('<SelectItem value="colaborador">');
    expect(operators).toContain('> Colaborador</span>');
    expect(mobileOperators).toContain('id="mobile-pin"');
  });

  it("separa os perfis no schema, migração e consultas do backend", () => {
    const schema = read("drizzle/schema.ts");
    const migration = read("drizzle/0106_add_admin_account_scope.sql");
    const router = read("server/routers-admin-auth.ts");
    expect(schema).toContain('accountScope: mysqlEnum("accountScope", ["administrator", "operator"])');
    expect(migration).toContain("ADD COLUMN `accountScope`");
    expect(migration).toContain("SET `accountScope` = 'operator'");
    expect(router).toContain('where: eq(adminAccounts.accountScope, "administrator")');
    expect(router).toContain('listAdminOperatorsWithPermissions');
    expect(router).toContain('eq(adminAccounts.accountScope, "operator")');
    expect(router).toContain('createOperator: operatorAdminProcedure');
    expect(router).toContain('role: z.enum(["production", "admin", "colaborador"]).default("production")');
    expect(router).toContain('role: z.enum(["production", "admin", "colaborador"]).optional()');
    expect(router).toContain("sql`${adminAccounts.role} in ('admin', 'colaborador')`");
  });

  it("usa o mesmo gate administrativo nas mutations da tela de operadores", () => {
    const router = read("server/routers-admin-auth.ts");
    expect(router).toContain("const operatorAdminProcedure = adminOrManusAuthProcedure.use");
    expect(router).toContain("const isAuthorizedScope = (ctx as any).authType === \"manus\" || adminUser?.accountScope === \"administrator\";");
    expect(router).toContain("createOperator: operatorAdminProcedure");
    expect(router).toContain("updateOperatorPermissions: operatorAdminProcedure");
    expect(router).not.toContain("createOperator: superAdminProcedure");

    const operatorsPage = read("client/src/pages/admin/AdminOperadores.tsx");
    expect(operatorsPage).toContain("role: createForm.role");
    expect(operatorsPage).toContain("role: editForm.role");
    expect(operatorsPage).toContain('colaborador: { label: "Colaborador"');
    expect(operatorsPage).toContain('key: "VENDAS.DASHBOARD"');
    expect(operatorsPage).toContain('key: "VENDAS.CARRINHO"');
    expect(operatorsPage).toContain("useState<string[] | null>([])");
    expect(operatorsPage).toContain("onChange={setCreatePermissions}");
    expect(operatorsPage).toContain("setCreatePermissions([])");
    expect(operatorsPage).toContain("permissions: createPermissions");
    expect(operatorsPage).toContain("permissions: editPermissions");

    const layout = read("client/src/components/AdminLayout.tsx");
    expect(layout).toContain('"Dashboard de Vendas": "VENDAS.DASHBOARD"');
    expect(layout).toContain("const filterNavByPermissions");
    expect(layout).toContain("filterNavByPermissions(roleFilteredItem)");
  });

  it("mantém a auditoria da expedição restrita a QR Code e ações de fábrica", () => {
    const layout = read("client/src/components/AdminLayout.tsx");
    const expedition = read("server/expeditionRouter.ts");
    expect(expedition).toContain('like(expeditionAuditLogs.action, "%QR Code%")');
    expect(expedition).toContain('like(expeditionAuditLogs.action, "Status alterado para%")');
    expect(expedition).toContain('like(expeditionAuditLogs.action, "Expedição:%")');
    expect(expedition).toContain('eq(adminAccounts.accountScope, "operator")');
    const adminRouter = read("server/routers-admin-auth.ts");
    expect(layout).toContain('{ label: "Logs de Auditoria", href: "/admin/auditoria" }');
    expect(adminRouter).toContain('action: "update_admin"');
    expect(adminRouter).toContain("query.auditLogs.findMany");
  });
});
