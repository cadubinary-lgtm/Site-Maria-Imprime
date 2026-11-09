import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

describe("catálogo segmentado", () => {
  it("mostra a quantidade real do carrinho e permite abrir o painel lateral", () => {
    const source = readFileSync(resolve(root, "client/src/pages/public/Catalog.tsx"), "utf8");

    expect(source).toContain("trpc.cart.getCount.useQuery()");
    expect(source).toContain("useCartDrawer");
    expect(source).toContain("onClick={openCart}");
    expect(source).toContain("Abrir carrinho com ${cartCount}");
  });

  it("mantém filtros úteis e paginação acessíveis sem exibir uma faixa de preço", () => {
    const source = readFileSync(resolve(root, "client/src/pages/public/Catalog.tsx"), "utf8");

    expect(source).toContain("aria-pressed={activeSegment === seg.id}");
    expect(source).toContain('htmlFor="search"');
    expect(source).not.toContain("Faixa de Preço");
    expect(source).not.toContain("priceRange");
    expect(source).not.toContain("setPriceRange");
    expect(source).not.toContain('>Segmento</Label>');
    expect(source).toContain('CardContent className="px-6 pb-6 pt-3 space-y-6"');
    expect(source).toContain('aria-label="Página anterior"');
    expect(source).toContain('aria-label="Próxima página"');
    expect(source).toContain('aria-current={currentPage === i + 1 ? "page" : undefined}');
    expect(source).not.toContain('<img src={seg.icon}');
  });

  it("separa segmentos e produtos somente no mobile, com retorno acessível", () => {
    const source = readFileSync(resolve(root, "client/src/pages/public/Catalog.tsx"), "utf8");

    expect(source).toContain('useState<"segments" | "products">');
    expect(source).toContain('setMobileCatalogView("products")');
    expect(source).toContain('setMobileCatalogView("segments")');
    expect(source).toContain('aria-label="Voltar para segmentos"');
    expect(source).toContain('className="hidden lg:grid lg:grid-cols-4 gap-6"');
    expect(source).toContain('className="lg:hidden"');
    expect(source).toContain('renderProductResults("grid grid-cols-2")');
  });

  it("coloca Todos os Produtos antes dos segmentos e mantém a busca acima da grade no Desktop", () => {
    const source = readFileSync(resolve(root, "client/src/pages/public/Catalog.tsx"), "utf8");

    expect(source).toContain("trpc.productSegments.getAllActiveProducts.useQuery");
    expect(source).toContain("const handleAllProducts = () => {");
    expect(source).toContain("Todos os Produtos");
    expect(source).toContain('className="lg:col-span-3"');
    expect(source).toContain('htmlFor="search"');
    expect(source).toContain('htmlFor="mobile-search"');
    expect(source).toContain("setShowAllProducts(false)");
  });

  it("reconhece o CTA all somente em viewport Desktop e preserva o Mobile", () => {
    const source = readFileSync(resolve(root, "client/src/pages/public/Catalog.tsx"), "utf8");

    expect(source).toContain('params.get("all") === "1" && window.innerWidth >= 1024');
    expect(source).toContain('const [showAllProducts, setShowAllProducts] = useState(requestedAllProducts);');
    expect(source).toContain('url.searchParams.set("all", "1")');
    expect(source).toContain('className="lg:hidden"');
  });
});
