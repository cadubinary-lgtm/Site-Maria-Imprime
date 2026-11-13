import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const quotationDetailPath = resolve(process.cwd(), "client/src/pages/admin/AdminQuotationDetail.tsx");
const source = readFileSync(quotationDetailPath, "utf8");

describe("cabeçalho comercial da proposta", () => {
  it("destaca a proposta e informa o responsável na tela", () => {
    expect(source).toContain('text-[clamp(1.2rem,1.8vw,1.55rem)]');
    expect(source).toContain('text-[10px] font-normal uppercase tracking-[0.04em] text-gray-500">Responsável:</span>');
    expect(source).toContain('text-[15px] font-semibold text-gray-900');
    expect(source).toContain('q.responsibleName?.trim() || adminUser?.name?.trim() || "Administração"');
  });

  it("mantém a identificação do responsável também no PDF", () => {
    expect(source).toContain('class="responsible"');
    expect(source).toContain('class="responsible-name"');
    expect(source).toContain(".proposal-block .responsible strong { color:#777; font-size:10px; font-weight:400; text-transform:uppercase; letter-spacing:0.03em; }");
    expect(source).toContain(".proposal-block .responsible-name { font-size:14px; font-weight:700; color:#171717; }");
    expect(source).toContain('escapeHtml(responsibleName)');
  });
});
