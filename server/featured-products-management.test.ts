import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

describe("gestão de produtos em destaque", () => {
  it("mantém o limite de 12 no servidor e grava a ordem dos selecionados", () => {
    const router = read("server/routers.ts");
    const schema = read("drizzle/schema.ts");

    expect(schema).toContain('isFeatured: boolean("isFeatured").default(false).notNull()');
    expect(schema).toContain('featuredPosition: int("featuredPosition").default(0).notNull()');
    expect(router).toContain("setProductFeatured: adminAnyProcedure");
    expect(router).toContain("reorderFeaturedProducts: adminAnyProcedure");
    expect(router).toContain("A ordem deve conter todos os produtos que estão em destaque.");
    expect(router).toContain("A ordem só pode incluir produtos que já estão em destaque.");
    expect(router).toContain("featuredPosition: index + 1");
    expect(router).toContain("featuredProducts.length >= 12");
    expect(router).toContain("Você pode manter no máximo 12 produtos em destaque.");
    expect(router).toContain("featuredPosition: featuredProducts.length + 1");
  });

  it("usa seleção explícita na home em vez do limite antigo de sete", () => {
    const home = read("client/src/components/home/FeaturedProducts.tsx");
    expect(home).toContain("Boolean(product.isFeatured)");
    expect(home).toContain(".slice(0, 12)");
    expect(home).not.toContain(".slice(0, 7)");
  });

  it("registra a página, o menu e o retorno administrativo", () => {
    const app = read("client/src/App.tsx");
    const menu = read("client/src/components/AdminLayout.tsx");
    const navigation = read("client/src/lib/adminNavigation.ts");
    const page = read("client/src/pages/admin/AdminFeaturedProducts.tsx");

    expect(app).toContain('path="/admin/produtos/destaques" component={AdminFeaturedProducts}');
    expect(menu).toContain('{ label: "Produtos em destaque", href: "/admin/produtos/destaques" }');
    expect(navigation).toContain("dashboard|carrossel|destaques");
    expect(page).toContain("MAX_FEATURED_PRODUCTS = 12");
    expect(page).toContain("Adicionar produtos");
    expect(page).toContain("Retirar");
    expect(page).toContain("moveFeatured");
    expect(page).toContain('direction: "up" | "down"');
    expect(page).toContain("Use as setas para definir a ordem de exibição.");
    expect(page).toContain("para cima");
    expect(page).toContain("para baixo");
  });
});
