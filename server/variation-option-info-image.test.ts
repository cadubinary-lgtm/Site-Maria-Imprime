import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const schema = readFileSync(resolve(root, "drizzle/schema.ts"), "utf8");
const migration = readFileSync(resolve(root, "drizzle/0126_add_variation_option_info_image.sql"), "utf8");
const offsetRouter = readFileSync(resolve(root, "server/variationsOffsetRouter.ts"), "utf8");
const cvRouter = readFileSync(resolve(root, "server/variationsCvRouter.ts"), "utf8");
const adminOffset = readFileSync(resolve(root, "client/src/pages/admin/AdminVariationsOffset.tsx"), "utf8");
const adminCv = readFileSync(resolve(root, "client/src/pages/admin/AdminVariationsCv.tsx"), "utf8");
const control = readFileSync(resolve(root, "client/src/components/admin/InfoImageControl.tsx"), "utf8");
const productDetail = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");

describe("imagem informativa das opções de variação", () => {
  it("mantém a coluna opcional e migration não destrutiva", () => {
    expect(schema).toContain('infoImageUrl: text("infoImageUrl")');
    expect(migration).toContain("ADD COLUMN IF NOT EXISTS `infoImageUrl` TEXT NULL");
  });

  it("expõe upload e remoção protegidos nos dois escopos", () => {
    for (const source of [offsetRouter, cvRouter]) {
      expect(source).toContain("uploadOptionInfoImage");
      expect(source).toContain("removeOptionInfoImage");
      expect(source).toContain("storagePut");
      expect(source).toContain("updateVariationOption(input.optionId, { infoImageUrl: null })");
    }
  });

  it("oferece adicionar/substituir/remover no Admin e só renderiza o controle quando houver imagem", () => {
    for (const source of [adminOffset, adminCv]) expect(source).toContain("InfoImageControl");
    expect(control).toContain("h-7 w-7 rounded object-cover border border-pink-300");
    expect(control).toContain("Substituir imagem informativa");
    expect(control).toContain('title="Remover imagem"');
    expect(control).toContain('<Trash2 className="h-3.5 w-3.5" />');
    expect(productDetail).toContain("opt.infoImageUrl");
    expect(productDetail).toContain("stopPropagation");
    expect(productDetail).toContain("infoImageOption");
    expect(productDetail).not.toContain("onMouseEnter={() => setInfoImageOption");
    expect(control).toContain("gap-3");
    expect(adminOffset).toContain('className="flex gap-3 items-center px-3 py-2"');
    expect(adminCv).toContain('className="flex gap-3 items-center px-3 py-2"');
    expect(adminOffset).toContain('<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />');
    expect(adminCv).toContain('<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />');
  });
});
