import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("Cadastro administrativo de clientes", () => {
  const form = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminCustomers.tsx"), "utf8");
  const crmRouter = readFileSync(resolve(process.cwd(), "server/routers-crm.ts"), "utf8");
  const customerAuth = readFileSync(resolve(process.cwd(), "server/routers/customerAuth.ts"), "utf8");

  it("não bloqueia campos vazios no formulário e aplica uppercase visual", () => {
    expect(form).toContain('className="uppercase"');
    expect(form).not.toContain('Nome *</span>');
    expect(form).not.toContain('Sobrenome *</span>');
    expect(form).not.toContain('required={!isBalcaoCreation}');
    expect(form).not.toContain('minLength={8}');
  });

  it("normaliza nomes e endereço no backend administrativo", () => {
    expect(crmRouter).toContain('name: uppercase(input.name) || "NÃO INFORMADO"');
    expect(crmRouter).toContain('addressCity: uppercase(input.addressCity)');
    expect(customerAuth).toContain('input.firstName?.trim().toUpperCase()');
    expect(customerAuth).toContain('input.addressNeighborhood?.trim().toUpperCase()');
    expect(customerAuth).toContain('password: z.string().optional()');
    expect(customerAuth).toContain('const email = input.email?.toLowerCase().trim() || null;');
    expect(customerAuth).not.toContain('sem-email-');
    expect(customerAuth).toContain('passwordHash: password ? await bcrypt.hash(password, SALT_ROUNDS) : null');
  });
});
