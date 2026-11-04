import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("modo Vendas Loja", () => {
  it("mantém Vendas separado e adiciona o atalho Vendas Loja para /loja", () => {
    const layout = source("client/src/components/seller/SellerLayout.tsx");
    const app = source("client/src/App.tsx");
    const header = source("client/src/components/layout/Header.tsx");
    expect(layout).toContain('href: "/vendedor/vendas"');
    expect(layout).toContain('/api/seller/store-entry?return=%2Floja%3FsellerMode%3D1');
    expect(layout).toContain('label: "Vendas Loja"');
    expect(app).toContain('<Route path="/loja" component={Home} />');
    expect(app).toContain("<SellerStoreBar />");
    expect(app).toContain('isSellerStoreMode');
    expect(app).toContain('pt-14');
    expect(header).toContain('top-[50px]');
    expect(header).toContain("trpc.sellers.seller.me.useQuery");
    expect(header).toContain("activeSeller");
    expect(header).toContain("auth_sales_token");
    expect(header).toContain("const isSellerModeActive = isSellerStoreMode || Boolean(salesToken)");
    expect(header).toContain("{isSellerModeActive ? (");
    expect(header).toContain('Olá, {sellerDisplayName}');
    expect(header).toContain("SELLER_STORE_MODE_KEY");
  });

  it("associa o cliente escolhido ao carrinho do vendedor sem aceitar sellerId do navegador", () => {
    const bar = source("client/src/components/seller/SellerStoreBar.tsx");
    const checkout = source("client/src/pages/ecommerce/CheckoutPage.tsx");
    const router = source("server/routers.ts");
    expect(bar).toContain("SELLER_ASSOCIATED_CLIENT_KEY");
    expect(bar).toContain("SELLER_STORE_MODE_KEY");
    expect(bar).toContain("trpc.sellers.seller.clients.useQuery");
    expect(checkout).toContain("associatedClientId");
    expect(checkout).toContain("SELLER_ASSOCIATED_CLIENT_KEY");
    expect(checkout).toContain("SELLER_STORE_MODE_KEY");
    expect(checkout).toContain("isSellerStoreMode");
    expect(router).toContain("associatedClientId: z.number().int().positive().optional()");
    expect(router).toContain("resolvedLegacyClientId");
    expect(router).toContain("clientId: resolvedLegacyClientId ?? userId ?? 0");
    expect(router).toContain("sellerId: checkoutSeller?.id ?? null");
    const server = source("server/_core/index.ts");
    expect(server).toContain('/api/seller/store-entry');
    expect(server).toContain('/api/seller/store-auth');
    expect(server).toContain("auth_sales_token");
    expect(server).toContain("createSellerStoreHandoff");
    expect(server).toContain("consumeSellerStoreHandoff");
    expect(server).toContain("Path=/; HttpOnly; SameSite=Lax");
    const auth = source("server/admin-auth.ts");
    expect(auth).toContain("seller_store_handoff");
    expect(auth).toContain("consumeSellerStoreHandoff");
  });

  it("mantém seller.me silencioso fora de uma sessão de vendedor sem abrir as ações protegidas", () => {
    const router = source("server/sellersRouter.ts");
    expect(router).toContain("const sellerIdentityProcedure = publicProcedure.query");
    expect(router).toContain("if (!adminUser) return null;");
    expect(router).toContain("me: sellerIdentityProcedure");
    expect(router).toContain("const sellerProcedure = publicProcedure.use");
    expect(router).toContain("Acesso exclusivo ao painel do vendedor.");
  });

  it("exibe vendedor responsável nos dados administrativos, com fallback de venda direta", () => {
    const detail = source("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(detail).toContain("Vendedor Responsável");
    expect(detail).toContain("o.sellerName || o.salesOwnerName || \"Venda Direta (Site)\"");
  });

  it("encerra o modo Vendas Loja antes de sair e sempre retorna ao login do vendedor", () => {
    const auth = source("client/src/hooks/useAdminAuth.ts");
    const header = source("client/src/components/layout/Header.tsx");
    expect(auth).toContain("clearBrowserSessionState();");
    expect(auth).toContain('window.location.href = isSellerSession ? "/vendedor/login"');
    expect(header).toContain('await adminLogout("/vendedor/login")');
    expect(header).toContain("const sellerLogout = isSellerModeActive || adminUser?.role === \"seller\"");
  });
});
