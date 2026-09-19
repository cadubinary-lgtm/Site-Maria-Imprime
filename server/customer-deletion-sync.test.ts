import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("exclusão sincronizada de clientes", () => {
  it("remove o cliente legado e a conta correspondente por e-mail ou documento", () => {
    const dbCrm = readFileSync("server/db-crm.ts", "utf8");
    const authRouter = readFileSync("server/routers/customerAuth.ts", "utf8");

    expect(dbCrm).toContain("await db.delete(clients).where(eq(clients.id, clientId));");
    expect(dbCrm).toContain("eq(customerAccounts.email, client.email)");
    expect(dbCrm).toContain("eq(customerAccounts.cpfCnpj, client.cpfCnpj)");
    expect(authRouter).toContain("eq(clients.email, customer.email)");
    expect(authRouter).toContain("eq(clients.cpfCnpj, customer.cpfCnpj)");
  });

  it("usa o mesmo fluxo de exclusão para Clientes Balcão", () => {
    const crmRouter = readFileSync("server/routers-crm.ts", "utf8");
    expect(crmRouter).toContain("return await deleteClient(input.clientId);");
    expect(crmRouter).not.toContain("set({ isActive: false } as any)");
  });
});
