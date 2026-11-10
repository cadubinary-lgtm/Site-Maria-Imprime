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
});
