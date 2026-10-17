import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

describe("cadastro do cliente", () => {
  it("padroniza fundos, ícones, ações e termos na identidade rosa", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CustomerRegister.tsx"), "utf8");

    expect(source).toContain("HOME_PRIMARY_ACTION_CLASS");
    expect(source).toContain("from-pink-50");
    expect(source).toContain("text-pink-600");
    expect(source).toContain("accent-pink-600");
    expect(source).not.toContain("bg-orange-500 hover:bg-orange-600");
  });

  it("acessibiliza os controles de senha e o retorno de consulta de CEP", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CustomerRegister.tsx"), "utf8");

    expect(source).toContain('aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}');
    expect(source).toContain('aria-label={showConfirm ? "Ocultar confirmação de senha" : "Mostrar confirmação de senha"}');
    expect(source).toContain("aria-pressed={showPassword}");
    expect(source).toContain("aria-pressed={showConfirm}");
    expect(source).toContain('aria-label="Consultando CEP"');
  });

  it("envia somente dígitos na consulta de CEP mascarado", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CustomerRegister.tsx"), "utf8");

    expect(source).toContain("const digitsOnly = (value: string) => value.replace(/\\D/g, \"\");");
    expect(source).toContain("const cep = digitsOnly(form.addressZipCode);");
    expect(source).toContain("viacep.com.br/ws/${digitsOnly(cep)}/json/");
    expect(source).toContain("lastCepRequestedRef.current = cep;");
    expect(source).toContain("void lookupCep(cep);");
    expect(source).toContain("formatCepValue(e.target.value)");
    expect(source).toContain("CEP não encontrado. Confira os números");
    expect(source).toContain("Não foi possível consultar o CEP agora");
    expect(source).toContain("setCepMessage(\"CEP encontrado. Endereço preenchido automaticamente.\")");
  });

  it("mantém máscaras dinâmicas para telefone e CPF/CNPJ", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CustomerRegister.tsx"), "utf8");

    expect(source).toContain('name === "phone" ? formatPhone(value)');
    expect(source).toContain('name === "cpfCnpj" ? formatCpfCnpj(value)');
    expect(source).toContain('import { formatCpfCnpj, formatPhone, formatCep as formatCepValue, isValidCpfCnpj }');
    expect(source).toContain("isValidCpfCnpj(cpfDigits)");
    expect(source).toContain("Informe um CPF ou CNPJ válido.");
    expect(source).toContain("aria-invalid={cpfCnpjInvalid}");
  });
});
