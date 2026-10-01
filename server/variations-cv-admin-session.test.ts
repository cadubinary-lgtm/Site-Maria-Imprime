import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const router = readFileSync("server/variationsCvRouter.ts", "utf8");

describe("autorização das variações de Comunicação Visual", () => {
  it("aceita a sessão administrativa própria e o OAuth do Manus", () => {
    expect(router).toContain('import { adminOrManusAuthProcedure } from "./routers-admin-auth";');
    expect(router).toContain("const adminProcedure = adminOrManusAuthProcedure.use");
    expect(router).not.toContain("const adminProcedure = protectedProcedure.use");
  });

  it("mantém as mutações protegidas e limita o acesso aos perfis administrativos", () => {
    expect(router).toContain('role !== "admin" && role !== "superadmin"');
    expect(router).toContain("createType: adminProcedure");
    expect(router).toContain("deleteType: adminProcedure");
    expect(router).toContain("deleteOption: adminProcedure");
    expect(router).toContain("reorderTypes: adminProcedure");
  });
});
