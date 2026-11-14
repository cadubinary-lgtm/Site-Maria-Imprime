import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

describe("abas de clientes unificadas", () => {
  it("usa o mesmo ClientsManager com filtro por tipo nas quatro abas", () => {
    const app = read("client/src/App.tsx");
    const manager = read("client/src/pages/admin/ClientsManager.tsx");
    const layout = read("client/src/components/AdminLayout.tsx");

    expect(app).toContain('path: "/admin/clientes", component: ClientsManager');
    expect(app).toContain('path: "/admin/clientes-site", component: ClientesSite');
    expect(app).toContain('path: "/admin/clientes-balcao", component: ClientesBalcaoUnificado');
    expect(app).toContain('path: "/admin/clientes-revendedores", component: RevendedoresUnificados');
    expect(app).toContain('path: "/admin/clientes-agencias", component: AgenciasUnificadas');
    expect(manager).toContain('clientType: filterType || undefined');
    expect(manager).toContain('!isDashboardView && !showForm');
    expect(manager).toContain('defaultType === "site" ? "site"');
    expect(layout).toContain('href: "/admin/clientes-site"');
    expect(layout).toContain('href: "/admin/clientes-balcao"');
    expect(layout).toContain('href: "/admin/clientes-revendedores"');
    expect(layout).toContain('href: "/admin/clientes-agencias"');
  });

  it("mantém o tipo da aba ao abrir Novo Cliente", () => {
    const manager = read("client/src/pages/admin/ClientsManager.tsx");
    const customers = read("client/src/pages/admin/AdminCustomers.tsx");

    expect(manager).toContain('novo=cliente&tipo=${defaultType === "site" ? "site" : defaultType === "revendedor" ? "revendedor" : defaultType === "agencia" ? "agencia" : "balcao"}');
    expect(customers).toContain('requestedType === "balcao"');
    expect(customers).toContain('forcedClientType ?? "site"');
  });

  it("neutraliza autofill no formulário e mascara senha temporária como texto", () => {
    const customers = read("client/src/pages/admin/AdminCustomers.tsx");
    expect(customers).toContain('<form autoComplete="off"');
    expect(customers).toContain('name="cadastro_contato_campo" autoComplete="off" readOnly');
    expect(customers).toContain('type="text" name="cadastro_chave_temporaria" autoComplete="new-password"');
    expect(customers).toContain('className="[-webkit-text-security:disc]"');
    expect(customers).toContain('removeAttribute("readonly")');
    expect(customers).toContain('autoComplete="off" className="space-y-5"');
    expect(customers).toContain('name={`edicao_cliente_${String(key)}`}');
    expect(customers).toContain('name="edicao_cliente_chave"');
    const balcão = read("client/src/pages/admin/ClientesBalcao.tsx");
    expect(balcão).toContain('autoComplete="off" className="space-y-5"');
    expect(balcão).toContain('name={`edicao_balcao_${String(key)}`}');
  });
});
