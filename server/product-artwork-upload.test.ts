import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeArtworkUploadMode, artworkModeRequiresUpload, artworkModeLabel } from "../client/src/lib/artwork-upload-mode";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");
const schema = read("drizzle/schema.ts");
const productDetail = read("client/src/pages/ecommerce/ProductDetail.tsx");
const newProduct = read("client/src/pages/admin/AdminNewProduct.tsx");
const products = read("client/src/pages/admin/AdminProducts.tsx");
const specs = read("client/src/components/OrderItemSpecs.tsx");
const routers = read("server/routers.ts");
const migration = read("drizzle/0048_add_artwork_upload_mode.sql");

describe("envio de arte por produto", () => {
  it("normaliza full, logo, hidden e produtos legados sem campo novo", () => {
    expect(normalizeArtworkUploadMode("full", true)).toBe("full");
    expect(normalizeArtworkUploadMode("logo", true)).toBe("logo");
    expect(normalizeArtworkUploadMode("hidden", true)).toBe("hidden");
    expect(normalizeArtworkUploadMode(undefined, false)).toBe("hidden");
    expect(normalizeArtworkUploadMode(undefined, true)).toBe("full");
    expect(artworkModeRequiresUpload("full")).toBe(true);
    expect(artworkModeRequiresUpload("logo")).toBe(true);
    expect(artworkModeRequiresUpload("hidden")).toBe(false);
    expect(artworkModeLabel("logo")).toBe("Logo enviada");
    expect(artworkModeLabel("hidden")).toBe("Arte pronta / Modelo padrão");
  });

  it("mantém a compatibilidade legada e oferece os três modos nos formulários administrativos", () => {
    expect(schema).toContain('showArtworkUpload: boolean("showArtworkUpload").default(true).notNull()');
    expect(schema).toContain('artworkUploadMode: varchar("artworkUploadMode", { length: 16 }).default("full").notNull()');
    for (const form of [newProduct, products]) {
      expect(form).toContain("artworkUploadMode");
      expect(form).toContain("Arte Completa");
      expect(form).toContain("Apenas Logo");
      expect(form).toContain("Arte pronta / Sem envio");
    }
  });

  it("persiste o modo novo e mantém fallback booleano para produtos antigos", () => {
    expect(routers).toContain('artworkUploadMode: z.enum(["full", "logo", "hidden"]).optional()');
    expect(routers).toContain('input.artworkUploadMode ?? (input.showArtworkUpload === false ? "hidden" : "full")');
    expect(routers).toContain('updateData.showArtworkUpload = input.artworkUploadMode !== "hidden"');
    expect(migration).toContain("ADD COLUMN `artworkUploadMode` varchar(16) NOT NULL DEFAULT 'full'");
  });

  it("exige upload em full/logo, mas oculta e renumera a etapa em hidden", () => {
    expect(productDetail).toContain("const artworkUploadMode = normalizeArtworkUploadMode");
    expect(productDetail).toContain("const requiresArtwork = artworkModeRequiresUpload(artworkUploadMode);");
    expect(productDetail).toContain("title={artworkUploadMode === \"logo\" ? \"Enviar Minha Logo\" : \"Enviar Minha Arte\"}");
    expect(productDetail).toContain("Envie apenas o arquivo da sua logo para aplicarmos no modelo padrão deste produto.");
    expect(productDetail).toContain("const prazoStepIdx = artworkStepIdx + (requiresArtwork ? 1 : 0);");
    expect(productDetail).toContain("if (requiresArtwork && !artComplete)");
    expect(productDetail).not.toContain("fileStepIdx");
  });

  it("usa os rótulos corretos nos resumos e na OS", () => {
    expect(specs).toContain("artworkModeLabel(artworkMode)");
    expect(specs).toContain("artworkUploadMode?: ArtworkUploadMode | string | null;");
    expect(read("client/src/pages/admin/AdminOrderDetail.tsx")).toContain("artworkModeLabel(normalizedArtworkMode)");
    expect(read("client/src/pages/ecommerce/CartPage.tsx")).toContain("artworkUploadMode={item.artworkUploadMode}");
    expect(read("client/src/components/CartSidePanel.tsx")).toContain("artworkUploadMode={item.artworkUploadMode}");
  });
});
