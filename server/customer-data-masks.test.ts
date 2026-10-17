import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

describe("máscaras de dados de clientes", () => {
  it("formata CPF/CNPJ e telefone na listagem geral e no contato de WhatsApp", () => {
    const source = readFileSync(resolve(root, "client/src/pages/admin/AdminCustomers.tsx"), "utf8");
    expect(source).toContain("formatCpfCnpj(customer.cpfCnpj)");
    expect(source).toContain("formatPhone(customer.phone)");
    expect(source).toContain("WhatsAppContact value={formatPhone(customer.phone)}");
  });

  it("formata documentos e telefones também na listagem CRM legada", () => {
    const source = readFileSync(resolve(root, "client/src/pages/admin/ClientsManager.tsx"), "utf8");
    expect(source).toContain('import { formatCpfCnpj, formatPhone } from "@/lib/inputMasks"');
    expect(source).toContain("formatCpfCnpj(client.cpfCnpj)");
    expect(source).toContain("formatPhone(client.phone || client.whatsapp || \"\")");
  });

  it("persiste telefone somente com dígitos nos fluxos de cadastro e merge", () => {
    const source = readFileSync(resolve(root, "server/routers/customerAuth.ts"), "utf8");
    expect(source).toContain('phone: input.phone?.replace(/\\D/g, "") || null');
    expect(source).toContain('phone: input.phone?.replace(/\\D/g, "") || existingAccount.phone || null');
    expect(source).toContain('phone: input.phone?.replace(/\\D/g, "") || legacyClient.phone || legacyClient.whatsapp || null');
  });
});
