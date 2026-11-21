import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

describe("Ponto de Referência do endereço de entrega", () => {
  it("persiste o campo no schema e nos contratos de cliente", () => {
    expect(read("drizzle/schema.ts")).toContain("addressReference:");
    expect(read("server/routers/customerAuth.ts")).toContain("addressReference: z.string().optional()");
    expect(read("server/routers-crm.ts")).toContain("addressReference: z.string().optional()");
  });

  it("exibe e edita a referência no cadastro, Minha Conta e painel", () => {
    expect(read("client/src/pages/ecommerce/CustomerRegister.tsx")).toContain("Ponto de Referência");
    expect(read("client/src/pages/cliente/MyAccountPage.tsx")).toContain("profile-address-reference");
    expect(read("client/src/pages/admin/AdminCustomers.tsx")).toContain('field("addressReference"');
    expect(read("client/src/pages/admin/ClientsManager.tsx")).toContain("customer.addressReference");
  });

  it("hidrata o endereço e salva alterações para o cliente autenticado", () => {
    expect(read("client/src/pages/ecommerce/ProductDetail.tsx")).toContain("customerProfile.addressReference");
    expect(read("client/src/pages/ecommerce/CartPage.tsx")).toContain("customerProfile.addressReference");
    expect(read("client/src/pages/ecommerce/CheckoutPage.tsx")).toContain("profile?.addressReference");
    expect(read("client/src/pages/ecommerce/CheckoutPage.tsx")).toContain("updateCustomerProfile.mutateAsync");
    expect(read("client/src/pages/ecommerce/ProductDetail.tsx")).toContain("updateCustomerProfile.mutateAsync");
    expect(read("client/src/pages/ecommerce/CartPage.tsx")).toContain("updateCustomerProfile.mutateAsync");
  });
});
