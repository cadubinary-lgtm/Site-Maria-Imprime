import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const helper = readFileSync(resolve(root, "server/db-product-segments.ts"), "utf8");
const carousel = readFileSync(resolve(root, "client/src/components/home/CategoriesCarousel.tsx"), "utf8");
const manager = readFileSync(resolve(root, "client/src/pages/erp/SegmentsManager.tsx"), "utf8");

describe("ordem dos segmentos no acesso rápido da homepage", () => {
  it("consulta os segmentos públicos pela posição persistida", () => {
    expect(helper).toContain(".orderBy(asc(segments.position), asc(segments.id))");
  });

  it("mantém a homepage consumindo a mesma lista pública ordenada", () => {
    expect(carousel).toContain("trpc.productSegments.getAllSegments.useQuery()");
    expect(carousel).toContain("(segments as any[]).map((segment)");
  });

  it("persiste a ordem alterada pelo gerenciador", () => {
    expect(manager).toContain("body: JSON.stringify({ order: ordered.map((s, i) => ({ id: s.id, position: i + 1 })) })");
    expect(manager).toContain("setLocalOrder(newOrder.map((s) => s.id))");
  });
});
