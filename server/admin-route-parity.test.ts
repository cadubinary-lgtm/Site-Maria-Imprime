import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/App.tsx"), "utf8");

function extractCanonicalPaths() {
  const block = source.match(/const ADMIN_ROUTES:[\s\S]*?= \[[\s\S]*?\] as const;/)?.[0] ?? "";
  return [...block.matchAll(/path: "([^"]+)"/g)].map((match) => match[1]);
}

describe("paridade das rotas administrativas", () => {
  it("mantém uma única lista canônica de paths administrativos sem duplicidade", () => {
    const paths = extractCanonicalPaths();
    expect(paths.length).toBeGreaterThan(0);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toContain("/admin");
    expect(paths).toContain("/admin/pedidos/:id");
    expect(paths).toContain("/admin/financeiro/relatorio-entregas");
  });

  it("faz os shells Manus e oficial renderizarem o mesmo AdminRouteSwitch", () => {
    const manusStart = source.indexOf("function AdminProtectedRoutesManus()");
    const officialStart = source.indexOf("function AdminProtectedRoutes()", manusStart + 1);
    const manusShell = source.slice(manusStart, officialStart);
    const officialShell = source.slice(officialStart, source.indexOf("function Router()", officialStart));

    expect(manusShell).toContain("return <AdminRouteSwitch />;");
    expect(officialShell).toContain("return <AdminRouteSwitch />;");
    expect(source.match(/const ADMIN_ROUTES/g)?.length).toBe(1);
    expect(source.match(/function AdminRouteSwitch/g)?.length).toBe(1);
  });
});
