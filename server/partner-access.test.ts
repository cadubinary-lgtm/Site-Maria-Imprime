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
    expect(router).toContain('password: z.string().min(8, "A senha temporária deve ter ao menos 8 caracteres")');
    expect(router).toContain("bcrypt.hash(input.password, SALT_ROUNDS)");
    expect(router).toContain('accountType: z.enum(["customer", "reseller", "agency"])');
    expect(router).toContain("addressZipCode: input.addressZipCode?.trim() || null");
  });

  it("exibe reenvio de acesso nas listas de contas e balcão", () => {
    const customersPage = readFileSync("client/src/pages/admin/AdminCustomers.tsx", "utf8");
    const balcãoPage = readFileSync("client/src/pages/admin/ClientesBalcao.tsx", "utf8");
    const allCustomersPage = readFileSync("client/src/pages/admin/ClientsManager.tsx", "utf8");

    expect(customersPage).toContain("Reenviar acesso");
    expect(customersPage).not.toContain("{partnerType && (");
    expect(customersPage).toContain("Recolher ações de");
    expect(balcãoPage).toContain("adminResendPartnerInvite");
    expect(balcãoPage).toContain("onClick={() => resendCustomerAccess.mutate({ email: client.email })}");
    expect(balcãoPage).toContain("Recolher ações de");
    expect(allCustomersPage).toContain("Reenviar acesso");
    expect(allCustomersPage).toContain("toggleActionExpansion(customerActionKey)");
  });
});
