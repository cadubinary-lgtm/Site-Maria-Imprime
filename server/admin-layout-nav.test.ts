import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const appSource = readFileSync(resolve(root, "client/src/App.tsx"), "utf8");

describe("navegação lateral administrativa", () => {
  it("usa o destaque rosa da identidade administrativa nos itens ativos e indicadores", () => {
    const source = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");

    expect(source).toContain('isActive ? "bg-pink-600 text-white font-medium"');
    expect(source).toContain('Badge className="bg-pink-600 text-white text-[10px] px-1.5 py-0 h-4"');
    expect(source).not.toContain('isActive ? "bg-orange-500 text-white font-medium"');
  });

  it("expõe o estado e o conteúdo controlado dos grupos retráteis", () => {
    const source = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");

    expect(source).toContain("aria-expanded={open}");
    expect(source).toContain("aria-controls={groupContentId}");
    expect(source).toContain("id={groupContentId}");
  });

  it("identifica a seção de pedidos e orçamentos como Comercial / Vendas", () => {
    const source = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");

    expect(source).toContain('label: "COMERCIAL / VENDAS"');
    expect(source).not.toContain('label: "VENDAS"');
  });

  it("mantém dashboards Comercial e Relatórios em rotas distintas", () => {
    const source = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");

    expect(source).toContain('{ label: "Dashboards", href: "/admin/relatorios" }');
    expect(source).toContain('{ label: "Relatórios Gerenciais", href: "/admin/erp" }');
    expect(source).toContain('label: "MEIOS DE PAGAMENTO"');
    expect(appSource).toContain('path="/admin/relatorios" component={AdminDashboard}');
  });

  it("organiza Vendedores, Comissões e Pedidos Excluídos nos grupos solicitados", () => {
    const source = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");
    const commercialStart = source.indexOf('label: "COMERCIAL / VENDAS"');
    const financeStart = source.indexOf('label: "FINANCEIRO"');
    const accessStart = source.indexOf('label: "GESTÃO DE ACESSOS"');
    const siteSettingsStart = source.indexOf('// Configurações públicas');
    const commercialMenu = source.slice(commercialStart, financeStart);
    const financeMenu = source.slice(financeStart, accessStart);
    const accessMenu = source.slice(accessStart, siteSettingsStart);

    expect(commercialMenu).toContain('{ label: "Pedidos Excluídos", href: "/admin/pedidos-excluidos" }');
    expect(commercialMenu).not.toContain('{ label: "Vendedores", href: "/admin/vendedores" }');
    expect(financeMenu).toContain('{ label: "Comissões", href: "/admin/comissoes" }');
    expect(accessMenu).toContain('{ label: "Vendedores", href: "/admin/vendedores" }');
    expect(accessMenu).not.toContain('{ label: "Pedidos Excluídos", href: "/admin/pedidos-excluidos" }');
  });

  it("posiciona Produtos e Clientes antes de Logística sem alterar os grupos", () => {
    const source = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");
    const productsIndex = source.indexOf('label: "PRODUTOS"');
    const crmIndex = source.indexOf('label: "CLIENTES"');
    const logisticsIndex = source.indexOf('label: "LOGÍSTICA"');

    expect(productsIndex).toBeGreaterThan(-1);
    expect(crmIndex).toBeGreaterThan(productsIndex);
    expect(logisticsIndex).toBeGreaterThan(crmIndex);
    expect(source).toContain('{ label: "Expedição", href: "/admin/logistica/expedicao" }');
    expect(source).toContain('{ label: "Todos os Produtos", href: "/admin/produtos" }');
    expect(source).toContain('{ label: "Todos os Clientes", href: "/admin/clientes" }');
  });

  it("mantém Gestão de Acessos separada e preserva Dados da Empresa em Configurações do Site", () => {
    const source = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");
    const systemMenuStart = source.indexOf('label: "GESTÃO DE ACESSOS"');
    const siteSettingsStart = source.indexOf('// Configurações públicas');
    const systemMenu = source.slice(systemMenuStart, siteSettingsStart);

    expect(systemMenu).toContain('{ label: "Operador Admin", href: "/admin/operadores" }');
    expect(systemMenu).toContain('{ label: "Operador Mobile", href: "/admin/operadores-mobile" }');
    expect(systemMenu).not.toContain('label: "Integrações"');
    expect(systemMenu).not.toContain('label: "Dados da Empresa"');
    expect(source).toContain('{ label: "Dados da Empresa", href: "/admin/configuracoes-site/dados-da-empresa" }');
    expect(appSource).toContain('path="/admin/configuracoes-site/dados-da-empresa" component={AdminCompanySettings}');
  });
});
