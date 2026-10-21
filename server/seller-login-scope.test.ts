import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const auth = readFileSync(resolve(root, "server/admin-auth.ts"), "utf8");
const router = readFileSync(resolve(root, "server/routers-admin-auth.ts"), "utf8");
const loginPage = readFileSync(resolve(root, "client/src/pages/seller/SellerLogin.tsx"), "utf8");

describe("login comercial por escopo", () => {
  it("aceita role seller no loginSeller e não aplica o filtro de admin", () => {
    expect(auth).toContain('const allowedRoles = params.sellerOnly ? ["seller"] : ["superadmin", "admin"];');
    expect(auth).toContain("inArray(adminAccounts.role, allowedRoles as any)");
    expect(router).toContain("loginSeller: publicProcedure");
    expect(router).toContain('accountScope: "operator"');
    expect(router).toContain("sellerOnly: true");
  });

  it("mantém o fluxo de login comercial separado do cliente", () => {
    expect(loginPage).toContain("trpc.adminAuth.loginSeller.useMutation");
    expect(loginPage).toContain('window.location.assign("/?sellerMode=1")');
    expect(loginPage).toContain("clearBrowserSessionState");
  });
});
