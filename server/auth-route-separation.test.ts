import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("separação de autenticação por perfil", () => {
  it("mantém /login exclusivo para clientes", () => {
    const source = read("client/src/pages/ecommerce/CustomerLogin.tsx");
    expect(source).toContain("Acesse sua conta de cliente");
    expect(source).not.toContain("loginSeller");
    expect(source).not.toContain("É vendedor?");
  });

  it("expõe uma página independente para vendedores", () => {
    const app = read("client/src/App.tsx");
    const sellerLogin = read("client/src/pages/seller/SellerLogin.tsx");
    expect(app).toContain('path="/vendedor/login"');
    expect(sellerLogin).toContain("adminAuth.loginSeller");
    expect(sellerLogin).toContain("sellerMode=1");
    expect(sellerLogin).toContain("clearBrowserSessionState");
  });

  it("mantém o dashboard administrativo em rota explícita", () => {
    const app = read("client/src/App.tsx");
    const adminLogin = read("client/src/pages/admin/AdminLogin.tsx");
    expect(app).toContain('path="/admin/dashboard"');
    expect(adminLogin).toContain('navigate("/admin/dashboard")');
    expect(adminLogin).toContain('logout("/vendedor/login")');
  });

  it("derruba a sessão cruzada no servidor", () => {
    const adminRouter = read("server/routers-admin-auth.ts");
    const customerRouter = read("server/routers/customerAuth.ts");
    expect(adminRouter).toContain('clearCookie("customer_session"');
    expect(customerRouter).toContain('clearCookie("admin_session"');
  });

  it("limpa estado local no logout do cliente e do painel", () => {
    const cleanup = read("client/src/lib/sessionCleanup.ts");
    const hook = read("client/src/hooks/useAdminAuth.ts");
    const account = read("client/src/pages/cliente/MyAccountPage.tsx");
    expect(cleanup).toContain("localStorage.clear");
    expect(cleanup).toContain("sessionStorage.clear");
    expect(hook).toContain("clearBrowserSessionState");
    expect(account).toContain("clearBrowserSessionState");
  });
});
