import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("acesso seguro de parceiros", () => {
  it("mantém perfis internos e permite senha temporária definida pelo administrador", () => {
    const schema = readFileSync("drizzle/schema.ts", "utf8");
    const router = readFileSync("server/routers/customerAuth.ts", "utf8");
    expect(schema).toContain('accountType: mysqlEnum("accountType", ["customer", "balcao", "reseller", "agency"])');
    expect(router).toContain("adminCreatePartnerAccount");
    expect(router).toContain("adminResendPartnerInvite");
    expect(router).toContain('email: z.string().email().optional()');
    expect(router).toContain("Cliente não possui uma conta de acesso ao site.");
    expect(router).toContain("sendPasswordResetEmail(email");
    expect(router).toContain("password: z.string().optional()");
    expect(router).toContain("bcrypt.hash(input.password, SALT_ROUNDS)");
    expect(router).toContain('accountType: z.enum(["customer", "reseller", "agency"])');
    expect(router).toContain("addressZipCode: input.addressZipCode?.trim() || null");
  });

  it("exibe reenvio somente para contas reais do site", () => {
    const customersPage = readFileSync("client/src/pages/admin/AdminCustomers.tsx", "utf8");
    const balcãoPage = readFileSync("client/src/pages/admin/ClientesBalcao.tsx", "utf8");
    const allCustomersPage = readFileSync("client/src/pages/admin/ClientsManager.tsx", "utf8");

    expect(customersPage).toContain("Reenviar acesso");
    expect(customersPage).not.toContain("{partnerType && (");
    expect(customersPage).toContain("Recolher ações de");
    expect(balcãoPage).not.toContain("resendCustomerAccess");
    expect(balcãoPage).toContain("Recolher ações de");
    expect(allCustomersPage).toContain("Reenviar acesso");
    expect(allCustomersPage).toContain("client.source === \"site\" && client.externalId");
    expect(allCustomersPage).toContain("resendCustomerAccess.mutate({ customerId: client.externalId })");
    expect(allCustomersPage).toContain("toggleActionExpansion(customerActionKey)");
  });
});
