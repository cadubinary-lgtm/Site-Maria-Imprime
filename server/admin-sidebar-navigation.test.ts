import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { normalizeAdminMenuSearch } from "../client/src/lib/admin-menu-search";

const source = readFileSync(resolve(__dirname, "../client/src/components/AdminLayout.tsx"), "utf8");

describe("navegação da sidebar administrativa", () => {
  it("mantém o campo de menu fora do autofill de credenciais", () => {
    expect(source).toContain('type="search"');
    expect(source).toContain('name="admin-menu-search"');
    expect(source).toContain('autoComplete="off"');
    expect(source).toContain('data-form-type="other"');
    expect(source).toContain('role="search" aria-label="Busca do menu administrativo"');
    expect(source).toContain('readOnly={!menuSearchFocused}');
    expect(source).toContain('normalizeAdminMenuSearch(event.target.value)');
    expect(source).toContain('event.currentTarget.value = nextQuery');
    expect(source).toContain('data-lpignore="true"');
    expect(source).toContain('data-1p-ignore="true"');
  });

  it.each(["admin@example.com", " operator@example.com ", "saved-user@host"])("descarta credencial preenchida na busca: %s", (value) => {
    expect(normalizeAdminMenuSearch(value)).toBe("");
  });

  it.each(["", "Configurações", "Pré-Impressão", "Pedidos", "inexistente"])("preserva texto de busca manual: %s", (value) => {
    expect(normalizeAdminMenuSearch(value)).toBe(value);
  });

  it("mantém permissão de logística e fornece saída quando a busca não encontra menus", () => {
    expect(source).toContain('"LOGÍSTICA": "LOGISTICA"');
    expect(source).toContain('label: "Configurações", href: "/admin/logistica/configuracoes"');
    expect(source).toContain('if (item.item && !hasPermission(item.item.label)) return null');
    expect(source).toContain('const visibleItem = filterNavByRole(item)');
    expect(source).toContain('aria-label="Limpar busca do menu"');
    expect(source).toContain('Nenhum menu encontrado.');
  });

  it("continua salvando e restaurando a posição da sidebar ao navegar", () => {
    expect(source).toContain("localStorage.setItem(SIDEBAR_SCROLL_KEY, String(scrollTop))");
    expect(source).toContain("navRef.current.scrollTop = parseInt(saved, 10)");
  });
});
