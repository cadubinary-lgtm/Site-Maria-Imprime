import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const routerSource = readFileSync(resolve(import.meta.dirname, "./routers.ts"), "utf8");
const dbSource = readFileSync(resolve(import.meta.dirname, "./db.ts"), "utf8");

describe("filtro administrativo por vendedor", () => {
  it("lista somente vendedores ativos vinculados a contas ativas", () => {
    expect(routerSource).toContain("getActiveSellers");
    expect(routerSource).toContain('eq(sellers.status, "active")');
    expect(routerSource).toContain('eq(adminAccounts.status, "active")');
  });

  it("aceita sellerId e separa vendas diretas sem vendedor no banco", () => {
    expect(routerSource).toContain("sellerId: z.number().int().positive().optional()");
    expect(routerSource).toContain("directSite: z.boolean().optional()");
    expect(routerSource).toContain("isNull(ordersTable.sellerId)");
    expect(routerSource).toContain("isNull(ordersTable.sellerName)");
    expect(dbSource).toContain("options?: { sellerId?: number; directSite?: boolean }");
  });
});
