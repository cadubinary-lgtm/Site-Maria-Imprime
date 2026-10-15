import { describe, expect, it } from "vitest";
import { formatCep, formatCnpj, formatCpf, formatCpfCnpj, formatPhone } from "../client/src/lib/inputMasks";
import { readFileSync } from "node:fs";

describe("máscaras de entrada brasileiras", () => {
  it("formata CPF, CNPJ, CEP e celular removendo caracteres não numéricos", () => {
    expect(formatCpf("abc12345678901")).toBe("123.456.789-01");
    expect(formatCnpj("12.345.678/0001-99")).toBe("12.345.678/0001-99");
    expect(formatCpfCnpj("12345678901")).toBe("123.456.789-01");
    expect(formatCpfCnpj("12345678000199")).toBe("12.345.678/0001-99");
    expect(formatCep("12a345678")).toBe("12345-678");
    expect(formatPhone("(11) 99999-0000")).toBe("(11) 99999-0000");
  });
});

describe("grid de Logística e entrega", () => {
  it("preserva as colunas superiores e remove apenas o ícone do valor do local", () => {
    const source = readFileSync("client/src/components/orders/OrderShippingPanel.tsx", "utf8");
    expect(source).toContain("grid grid-cols-1 sm:grid-cols-2");
    expect(source).toContain("<Truck className=\"h-3.5 w-3.5 flex-shrink-0 text-pink-500\"");
    expect(source).toContain("<DollarSign className=\"h-3.5 w-3.5 flex-shrink-0 text-emerald-500\"");
    expect(source).toContain("<MapPin className=\"h-3.5 w-3.5 flex-shrink-0 text-emerald-500\"");
    expect(source).toContain("Grátis (R$ 0,00)");
    expect(source).not.toContain("<MapPin className=\"mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-emerald-500\"");
  });
});
