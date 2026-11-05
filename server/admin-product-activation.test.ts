import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const adminPage = readFileSync(resolve(root, "client/src/pages/admin/AdminProducts.tsx"), "utf8");
const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
const segmentRouter = readFileSync(resolve(root, "server/routers-product-segments.ts"), "utf8");

describe("ativação de produtos na listagem administrativa", () => {
  it("exibe switch, usa mutation administrativa e confirma sucesso ou erro", () => {
    expect(adminPage).toContain("trpc.admin.getAllProducts.useQuery()");
    expect(adminPage).toContain("trpc.admin.setProductActive.useMutation");
    expect(adminPage).toContain("aria-label={`${product.isActive ? \"Desativar\" : \"Ativar\"} produto ${product.name}`}");
    expect(adminPage).toContain("toast.success(variables.isActive ? \"Produto ativado\" : \"Produto desativado\"");
    expect(adminPage).toContain("toast.error(\"Não foi possível alterar o status do produto\"");
  });

  it("mantém o histórico administrativo e filtra inativos no acesso público", () => {
    expect(router).toContain("setProductActive: adminAnyProcedure");
    expect(router).toContain("set({ isActive: input.isActive })");
    expect(db).toContain("where(eq(products.isActive, true)).limit(1000)");
    expect(segmentRouter).toContain("getActiveProductsBySegment");
    expect(segmentRouter).toContain("getProductsBySegmentAdmin");
  });
});
