import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editSource = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminProducts.tsx"), "utf8");
const createSource = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminNewProduct.tsx"), "utf8");
const sharedSource = readFileSync(resolve(process.cwd(), "client/src/components/products/AutoExpandingSpecificationTextarea.tsx"), "utf8");
const sources = [editSource, createSource];

describe("especificações técnicas no painel", () => {
  it("usa o textarea compartilhado e autoexpansível para textos longos", () => {
    for (const source of sources) {
      expect(source).toContain("<AutoExpandingSpecificationTextarea");
    }
    expect(sharedSource).toContain("rows={1}");
    expect(sharedSource).toContain('element.style.height = "auto"');
    expect(sharedSource).toContain("element.scrollHeight");
    expect(sharedSource).toContain("useLayoutEffect");
    expect(sharedSource).toContain("ResizeObserver");
  });

  it("mantém o texto no mesmo campo de estado, preservando quebras de linha", () => {
    for (const source of sources) {
      expect(source).toContain("value={spec.label}");
      expect(source).toContain("label: e.target.value");
      expect(source).not.toContain("split(\"\\n\")");
    }
    expect(sharedSource).toContain("value={value}");
  });
});
