import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const schema = readFileSync(resolve(process.cwd(), "drizzle/schema.ts"), "utf8");
const productDetail = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
const newProduct = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminNewProduct.tsx"), "utf8");
const products = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminProducts.tsx"), "utf8");
const specs = readFileSync(resolve(process.cwd(), "client/src/components/OrderItemSpecs.tsx"), "utf8");

describe("envio de arte por produto", () => {
  it("mantém o padrão ativado no schema e nos dois formulários administrativos", () => {
    expect(schema).toContain('showArtworkUpload: boolean("showArtworkUpload").default(true).notNull()');
    expect(newProduct).toContain("showArtworkUpload: true");
    expect(newProduct).toContain("Exibir 'Enviar Minha Arte' no configurador");
    expect(products).toContain("showArtworkUpload: true");
    expect(products).toContain("Exibir 'Enviar Minha Arte' no configurador");
  });

  it("trata ausência do campo legado como exigência de arte e false como exceção", () => {
    expect(productDetail).toContain("const requiresArtwork = product?.showArtworkUpload !== false;");
    expect(productDetail).toContain("{requiresArtwork && <AccordionStep");
    expect(productDetail).toContain("if (requiresArtwork && !artComplete)");
    expect(productDetail).toContain("if (requiresArtwork && fileMode === \"upload\"");
    expect(productDetail).toContain("const prazoStepIdx = artworkStepIdx + (requiresArtwork ? 1 : 0);");
    expect(productDetail).not.toContain("fileStepIdx");
  });

  it("não sinaliza pendência no resumo quando o produto é arte pronta", () => {
    expect(specs).toContain('showArtworkUpload === false ? "Arte pronta / Padrão do produto"');
    expect(specs).toContain("showArtworkUpload?: boolean | null;");
  });
});
