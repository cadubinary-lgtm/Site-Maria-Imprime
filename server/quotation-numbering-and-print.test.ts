import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { formatQuotationNumber } from "./db";

const quotationRouter = readFileSync(resolve(process.cwd(), "server/quotationsRouter.ts"), "utf8");
const quotationDetail = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminQuotationDetail.tsx"), "utf8");
const osPrint = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOSPrint.tsx"), "utf8");
const schema = readFileSync(resolve(process.cwd(), "drizzle/schema.ts"), "utf8");

 describe("numeração e impressão de orçamentos", () => {
  it("formata a sequência pública curta a partir de 1001", () => {
    expect(formatQuotationNumber(1001)).toBe("ORC-1001");
    expect(formatQuotationNumber(1002)).toBe("ORC-1002");
  });

  it("usa contador transacional na criação e duplicação", () => {
    expect(schema).toContain('nextQuotationNumber: int("nextQuotationNumber").notNull().default(1001)');
    expect(quotationRouter).toContain("allocateNextQuotationNumber");
    expect(quotationRouter).not.toContain("Date.now();\n  const rand");
  });

  it("preserva quebras de linha em personalizados na proposta e O.S.", () => {
    expect(quotationDetail).toContain("white-space:pre-line");
    expect(quotationDetail).toContain("whitespace-pre-line text-gray-600");
    expect(osPrint).toContain('whiteSpace: "pre-line"');
  });

  it("inclui UF depois da cidade nos endereços da proposta", () => {
    expect(quotationDetail).toContain("${q.clientCity}${q.clientState ? ` - ${q.clientState}` : \"\"}");
    expect(quotationDetail).toContain("formatQuotationDeliveryAddress(q)");
  });

  it("padroniza telefone, documentos e CEP em campos próprios", () => {
    expect(quotationDetail).toContain("Telefone / WhatsApp");
    expect(quotationDetail).toContain("formatBrazilPhone(company.whatsappNumber)");
    expect(quotationDetail).toContain("formatCpfCnpj(q.clientCpfCnpj)");
    expect(quotationDetail).toContain("formatPostalCode(q.clientZipCode)");
    expect(quotationDetail).toContain("formatPostalCode(company.zipCode)");
    expect(quotationDetail).toContain("getQuotationDeliveryPostalCode(q)");
    expect(quotationDetail).not.toContain("<label>WhatsApp</label>");
  });
});
