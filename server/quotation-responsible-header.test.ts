import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const quotationDetailPath = resolve(process.cwd(), "client/src/pages/admin/AdminQuotationDetail.tsx");
const source = readFileSync(quotationDetailPath, "utf8");

describe("cabeçalho comercial da proposta", () => {
  it("destaca a proposta e informa o responsável na tela", () => {
    expect(source).toContain('text-[clamp(1.2rem,1.8vw,1.55rem)]');
    expect(source).toContain('items-baseline justify-start');
    expect(source).toContain('text-[15px] font-normal text-gray-500">Responsável:</span>');
    expect(source).toContain('text-[15px] font-semibold text-gray-900');
    expect(source).toContain('q.responsibleName?.trim() || adminUser?.name?.trim() || "Administração"');
  });

  it("mantém a identificação do responsável também no PDF", () => {
    expect(source).toContain('class="responsible"');
    expect(source).toContain('class="responsible-name"');
    expect(source).toContain(".proposal-block { position:relative; display:flex; flex-direction:column; align-items:flex-start; justify-content:center; padding:6px 10px; text-align:left; }");
    expect(source).toContain(".proposal-block .responsible { margin-top:4px; display:flex; align-items:baseline; justify-content:flex-start; gap:4px; color:#171717; text-align:left; white-space:nowrap; }");
    expect(source).toContain(".proposal-block .responsible strong { color:#777; font-size:14px; font-weight:400; letter-spacing:0; }");
    expect(source).toContain(".proposal-block .responsible-name { font-size:14px; font-weight:700; color:#171717; }");
    expect(source).toContain('<strong>Responsável:</strong>');
    expect(source).toContain('escapeHtml(responsibleName)');
  });
});
