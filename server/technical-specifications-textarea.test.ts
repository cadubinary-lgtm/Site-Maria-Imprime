import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminProducts.tsx"), "utf8");

describe("especificações técnicas no painel", () => {
  it("usa textarea autoexpansível para textos longos", () => {
    expect(source).toContain("<textarea");
    expect(source).toContain("rows={1}");
    expect(source).toContain('e.currentTarget.style.height = "auto"');
    expect(source).toContain("e.currentTarget.scrollHeight");
  });

  it("mantém o texto no mesmo campo de estado, preservando quebras de linha", () => {
    expect(source).toContain("value={spec.label}");
    expect(source).toContain("label: e.target.value");
    expect(source).not.toContain("split(\"\\n\")");
  });
});
