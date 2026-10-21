import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("otimização automática das imagens de produto", () => {
  const uploader = read("client/src/components/products/ProductImageUploader.tsx");
  const compression = read("client/src/lib/product-image-compression.ts");
  const newProduct = read("client/src/pages/admin/AdminNewProduct.tsx");
  const editProduct = read("client/src/pages/admin/AdminProducts.tsx");

  it("usa um limite final de 2MB e reduz imagens grandes no navegador", () => {
    expect(compression).toContain("PRODUCT_IMAGE_MAX_BYTES = 2 * 1024 * 1024");
    expect(compression).toContain("optimizeProductImage");
    expect(compression).toContain("canvas.toBlob");
    expect(compression).toContain("context.drawImage");
    expect(uploader).toContain("const optimizedFile = await optimizeProductImage(file)");
    expect(uploader).toContain("formData.append(\"file\", optimizedFile)");
    expect(uploader).not.toContain("Arquivo muito grande");
  });

  it("aplica o mesmo uploader na criação, edição e arrastar-e-soltar", () => {
    expect(newProduct).toContain("<ProductImageUploader");
    expect(editProduct).toContain("<ProductImageUploader");
    expect(uploader).toContain("handleGalleryFilesDrop");
    expect(uploader).toContain("const droppedFile = event.dataTransfer.files?.[0]");
    expect(uploader).toContain("Foto principal otimizada e enviada!");
    expect(uploader).toContain("otimização automática");
  });
});
