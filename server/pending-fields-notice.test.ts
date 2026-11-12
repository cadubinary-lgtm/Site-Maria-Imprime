import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PENDING_FIELDS_NOTICE_MOTION } from "../client/src/lib/pending-fields-notice";

const productDetailSource = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");

describe("animação do aviso de campos pendentes", () => {
  it("combina entrada suave com respeito à preferência de redução de movimento", () => {
    expect(PENDING_FIELDS_NOTICE_MOTION).toContain("animate-in");
    expect(PENDING_FIELDS_NOTICE_MOTION).toContain("fade-in-0");
    expect(PENDING_FIELDS_NOTICE_MOTION).toContain("motion-reduce:animate-none");
  });

  it("orienta o cliente a completar os campos acima do aviso", () => {
    expect(productDetailSource).toContain("Quase pronto! Complete os campos acima:");
    expect(productDetailSource).not.toContain("Quase pronto! Complete os campos abaixo:");
  });

  it("usa a linguagem de primeira pessoa na etapa compartilhada de envio de arte", () => {
    expect(productDetailSource).toContain('title="Enviar Minha Arte"');
    expect(productDetailSource).toContain("Upload da minha arte");
    expect(productDetailSource).toContain("Clique para selecionar ou arraste seu arquivo");
    expect(productDetailSource).toContain("Clique para selecionar ou arraste seus arquivos");
    expect(productDetailSource).toContain("Link da minha arte");
    expect(productDetailSource).toContain('placeholder="https://chatgpt.com/minhaarte"');
    expect(productDetailSource).not.toContain("drive.google.com/sua-arte.pdf");
    expect(productDetailSource).toContain("PDF, PNG, JPG, CDR, PSD... — máx 100MB");
    expect(productDetailSource).not.toContain('title="Enviar minha arte"');
    expect(productDetailSource).not.toContain("Upload minha arte");
    expect(productDetailSource).not.toContain("PDF, PNG, JPG, TIFF, AI, CDR — máx 100MB");
    expect(productDetailSource).not.toContain(">\n                          Selecionar\n");
    expect(productDetailSource).not.toContain("Upload de arquivos");
    expect(productDetailSource).not.toContain("Link da arte");
  });
});
