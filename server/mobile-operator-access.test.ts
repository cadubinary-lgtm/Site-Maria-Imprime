import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

describe("acesso de operadores mobile e escopos de autenticação", () => {
  it("permite o mesmo e-mail em diretórios diferentes, mas não dentro do mesmo escopo", () => {
    const schema = read("drizzle/schema.ts");
    const migration = read("drizzle/0107_admin_email_per_scope.sql");
    const auth = read("server/admin-auth.ts");
    const router = read("server/routers-admin-auth.ts");

    expect(schema).not.toContain('email: varchar("email", { length: 255 }).notNull().unique()');
    expect(schema).toContain('emailPerScopeUnique: uniqueIndex("adminAccounts_email_scope_unique").on(table.email, table.accountScope)');
    expect(migration).toContain("DROP INDEX `adminAccounts_email_unique`");
    expect(migration).toContain("(`email`, `accountScope`)");
    expect(auth).toContain('accountScope?: "administrator" | "operator" | "any"');
    expect(auth).toContain('inArray(adminAccounts.accountScope, ["administrator", "operator"])');
    expect(router).toContain('eq(adminAccounts.accountScope, "administrator")');
    expect(router).toContain('eq(adminAccounts.accountScope, "operator")');
  });

  it("cria operador de produção com PIN e setor prontos para o QR Code", () => {
    const router = read("server/routers-admin-auth.ts");
    const expedition = read("server/expeditionRouter.ts");
    const adminOperators = read("client/src/pages/admin/AdminOperadores.tsx");
    const mobileOperators = read("client/src/pages/admin/AdminOperadoresMobile.tsx");
    const expeditionSettings = read("client/src/pages/admin/ExpeditionInternalSettings.tsx");
    const app = read("client/src/App.tsx");

    expect(router).toContain('pin: z.string().regex(/^\\d{4}$/, "O PIN deve conter exatamente 4 dígitos").optional()');
    expect(router).toContain('email: z.string().email().optional()');
    expect(router).toContain('sector: z.enum(["Produção", "Acabamento", "Expedição"]).default("Produção")');
    expect(router).toContain('if (input.role === "production" && !input.pin)');
    expect(router).toContain('expeditionPinHash: input.pin ? await hashPassword(input.pin) : null');
    expect(router).toContain('const createdId = Number((result as any).insertId ?? (result as any)[0]?.insertId)');
    expect(router).toContain('password: z.string().min(8, "Senha deve ter pelo menos 8 caracteres").optional()');
    expect(router).toContain('if (input.role !== "production" && !input.password)');
    expect(router).toContain('expeditionSector: input.role === "production" ? (input.sector ?? "Produção") : null');
    expect(expedition).toContain('sql`${adminAccounts.expeditionPinHash} IS NOT NULL`');
    expect(expedition).toContain('eq(adminAccounts.role, "production")');
    expect(adminOperators).not.toContain('id="create-operator-pin"');
    expect(adminOperators).toContain("listAdminOperatorsWithPermissions");
    expect(mobileOperators).toContain('id="mobile-pin"');
    expect(mobileOperators).not.toContain('mobile-password');
    expect(mobileOperators).not.toContain('createForm.password');
    expect(mobileOperators).toContain('trpc.expedition.listMobileOperators.useQuery');
    expect(mobileOperators).toContain('role: "production"');
    expect(expeditionSettings).toContain('id="new-operator-pin"');
    expect(expeditionSettings).toContain('id="new-operator-sector"');
    expect(expeditionSettings).not.toContain('id="new-operator-email"');
    expect(expeditionSettings).not.toContain('new-operator-password');
    expect(app).toContain('{ path: "/admin/operadores-mobile", component: AdminOperadoresMobile }');
  });

  it("deixa o operador de produção abrir o detalhe operacional vinculado ao fluxo", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('location.startsWith("/admin/pedidos/")');
    expect(app).toContain('get("view") === "production"');
    expect(app).toContain('const allowed = productionRoutes.some');
  });

  it("aceita admin via Manus OAuth e mantém o escopo obrigatório para sessão local", () => {
    const expedition = read("server/expeditionRouter.ts");

    expect(expedition).toContain("const role = ctx.adminUser?.role ?? ctx.user?.role;");
    expect(expedition).toContain('const isManusAdmin = ctx.authType === "manus" && isAdminRole;');
    expect(expedition).toContain('const isLocalAdministrator = ctx.adminUser?.accountScope === "administrator";');
    expect(expedition).toContain("if (!isAdminRole || (!isManusAdmin && !isLocalAdministrator))");
  });
});
