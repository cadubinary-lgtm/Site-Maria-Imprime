import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
const card = readFileSync(resolve(root, "client/src/components/orders/OrderItemWorkflowCard.tsx"), "utf8");
const detail = readFileSync(resolve(root, "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const prepress = readFileSync(resolve(root, "client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");

describe("refação por item e identificação visual", () => {
  it("usa o item selecionado como fonte canônica do pedido no envio", () => {
    expect(router).toContain("orderId: z.number().optional()");
    expect(router).toContain("where(eq(orderItemsT.id, input.orderItemId))");
    expect(router).toContain("const targetOrderId = targetItemBefore.orderId");
    expect(router).toContain("where(eq(orderItemsT.orderId, targetOrderId))");
    expect(router).toContain("orderId: targetOrderId");
    expect(router).toContain("O item selecionado não pertence ao pedido informado.");
  });

  it("renderiza Item X/Y no shell compartilhado nos dois modos do detalhe", () => {
    expect(card).toContain("itemIndex?: number");
    expect(card).toContain("totalItems?: number");
    expect(card).toContain("Item {itemIndex}/{totalItems}");
    expect(detail).toContain("itemIndex={index + 1}");
    expect(detail).toContain("itemIndex={i + 1}");
    expect(detail).toContain("totalItems={(order.items ?? []).length}");
    expect(detail).toContain("totalItems={(o.items ?? []).length}");
  });

  it("mantém a seção dedicada de refação e o estado inicial correto", () => {
    expect(prepress).toContain("Refazer Material / Pronto para iniciar a produção");
    expect(prepress).toContain("reworkItems");
    expect(router).toContain('preProductionStatus: isRework ? "refazendo_material"');
    expect(router).toContain('correctionAction: "rework"');
  });
});
