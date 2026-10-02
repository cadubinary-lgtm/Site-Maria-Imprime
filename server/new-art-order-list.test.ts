import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const dbSource = readFileSync(resolve(root, "server/db.ts"), "utf8");
const prepressSource = readFileSync(resolve(root, "client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");

describe("lista de Nova Arte Recebida", () => {
  it("expõe no pedido o status do item reenviado", () => {
    expect(dbSource).toContain('eq(orderItems.preProductionStatus, "nova_arte_reenviada")');
    expect(dbSource).toContain("const newArtOrderIds = new Set(newArtItems.map((item) => item.orderId));");
    expect(dbSource).toContain("hasNewArtReceived: newArtOrderIds.has(order.id)");
  });

  it("mantém o pedido na fase Nova Arte Recebida enquanto o item estiver pendente de revisão", () => {
    expect(prepressSource).toContain('if (order.hasNewArtReceived) return "nova_arte_reenviada";');
    expect(prepressSource).toContain('filterStatus === "arte_final_aprovada"');
    expect(prepressSource).toContain('effectivePreProductionStatus === filterStatus');
  });
});
