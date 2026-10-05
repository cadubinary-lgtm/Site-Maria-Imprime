import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const dbSource = readFileSync(resolve(root, "server/db.ts"), "utf8");
const prepressSource = readFileSync(resolve(root, "client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");

describe("lista de Nova Arte Recebida", () => {
  it("expõe no pedido o status do item reenviado", () => {
    expect(dbSource).toContain('eq(orderItems.preProductionStatus, "nova_arte_reenviada")');
    expect(dbSource).toContain("const newArtByOrder = new Map<number, typeof workflowItems>();");
    expect(dbSource).toContain("newArtReceivedItems: newArtByOrder.get(order.id) ?? []");
    expect(dbSource).toContain("hasNewArtReceived: newArtByOrder.has(order.id)");
    expect(dbSource).toContain('eq(orderItems.preProductionStatus, "arte_final_aprovada")');
    expect(dbSource).toContain("approvedItems: approvedByOrder.get(order.id) ?? []");
  });

  it("mantém o pedido na fase Nova Arte Recebida enquanto o item estiver pendente de revisão", () => {
    expect(prepressSource).toContain('import { getEffectivePrepressStatus, getPrepressIndicators, isActivePrepressOrder }');
    expect(prepressSource).toContain('filterStatus === "arte_final_aprovada"');
    expect(prepressSource).toContain('effectivePreProductionStatus === filterStatus');
    expect(prepressSource).toContain("const currentPreStatus = getEffectivePrepressStatus(order);");
    expect(prepressSource).not.toContain("newArtReceivedItems");
  });

  it("usa a mesma consulta enriquecida do badge para listar o pedido e a nova arte", () => {
    expect(prepressSource).toContain("trpc.admin.getAllOrders.useQuery");
    expect(prepressSource).toContain("refetchInterval: 10 * 1000");
    expect(prepressSource).toContain("refetchOnWindowFocus: true");
    expect(prepressSource).not.toContain("trpc.checkout.getAllOrders.useQuery");
  });
});
