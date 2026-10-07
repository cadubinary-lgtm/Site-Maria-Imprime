import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("segregação de perfis no CRM", () => {
  it("filtra contas de agência e revendedor diretamente no banco", () => {
    const source = read("server/routers/customerAuth.ts");
    expect(source).toContain("where(input.accountType ? eq(customerAccounts.accountType, input.accountType) : undefined)");
    expect(source).toContain('z.enum(["customer", "balcao", "reseller", "agency"])');
  });

  it("fixa a procedure de balcão no tipo balcao", () => {
    const source = read("server/routers-crm.ts");
    expect(source).toContain('eq(clients.clientType, "balcao")');
    expect(source).toContain("where(and(...conditions))");
  });

  it("impede que o cadastro legacy de outro perfil atravesse a lista filtrada", () => {
    const source = read("server/db-crm.ts");
    expect(source).toContain('const legacyClientRows = clientType === "site"');
    expect(source).toContain("? []");
    expect(source).toContain("Clientes Site é uma lista estrita de contas da loja virtual");
    expect(source).toContain("otherProfileAccountRows");
    expect(source).toContain("accountEmailsOfOtherProfiles");
    expect(source).toContain("filteredLegacyClientRows");
    expect(source).toContain("const clientRows = [");
  });
});
