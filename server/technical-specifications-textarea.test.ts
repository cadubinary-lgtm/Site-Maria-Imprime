import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editSource = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminProducts.tsx"), "utf8");
const createSource = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminNewProduct.tsx"), "utf8");
const sources = [editSource, createSource];

describe("especificações técnicas no painel", () => {
  it("usa textarea autoexpansível para textos longos", () => {
    for (const source of sources) {
      expect(source).toContain("<textarea");
      expect(source).toContain("rows={1}");
      expect(source).toContain('e.currentTarget.style.height = "auto"');
      expect(source).toContain("e.currentTarget.scrollHeight");
    }
  });

  it("mantém o texto no mesmo campo de estado, preservando quebras de linha", () => {
    for (const source of sources) {
      expect(source).toContain("value={spec.label}");
      expect(source).toContain("label: e.target.value");
      expect(source).not.toContain("split(\"\\n\")");
    }
  });
});
