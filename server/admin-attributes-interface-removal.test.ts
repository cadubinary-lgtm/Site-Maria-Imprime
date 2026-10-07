import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("remoção controlada da interface de atributos", () => {
  it("remove somente a página e a rota administrativa descontinuada", () => {
    const app = read("client/src/App.tsx");
    const sidebar = read("client/src/components/AdminLayout.tsx");

    expect(app).not.toContain("AdminAttributesManager");
    expect(app).not.toContain('path="/admin/atributos"');
    expect(sidebar).not.toContain('{ label: "Gerenciar Variações", href: "/admin/variacoes" }');
    expect(existsSync(resolve(process.cwd(), "client/src/pages/admin/AdminAttributesManager.tsx"))).toBe(false);
  });

  it("preserva models, tabelas e router de atributos usados pelos produtos", () => {
    const schema = read("drizzle/schema.ts");
    const router = read("server/routers.ts");

    ["attributes", "attributeValues", "productAttributes", "orderItemAttributes"].forEach((table) => {
      expect(schema).toContain(`export const ${table}`);
    });
    expect(router).toContain("attributes: attributesRouter");
  });
});
