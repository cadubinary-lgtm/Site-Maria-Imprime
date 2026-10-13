import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(__dirname, "../client/src/components/AdminLayout.tsx"), "utf8");

describe("navegação da sidebar administrativa", () => {
  it("mantém o campo de menu fora do autofill de credenciais", () => {
    expect(source).toContain('type="search"');
    expect(source).toContain('name="admin-menu-search"');
    expect(source).toContain('autoComplete="off"');
    expect(source).toContain('data-form-type="other"');
  });

  it("continua salvando e restaurando a posição da sidebar ao navegar", () => {
    expect(source).toContain("localStorage.setItem(SIDEBAR_SCROLL_KEY, String(scrollTop))");
    expect(source).toContain("navRef.current.scrollTop = parseInt(saved, 10)");
  });
});
