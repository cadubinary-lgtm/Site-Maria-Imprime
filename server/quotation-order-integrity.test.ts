import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("integridade entre orçamento convertido e pedido", () => {
  it("vincula o pedido ao orçamento, impede conversão duplicada e executa tudo em transação", () => {
    const schema = read("drizzle/schema.ts");
    const router = read("server/quotationsRouter.ts");
    const migration = read("drizzle/0103_add_quotation_id_to_orders.sql");

    expect(schema).toContain('quotationId: int("quotationId")');
    expect(migration).toContain("ADD COLUMN `quotationId` int NULL");
    expect(router).toContain("if (q.convertedOrderId)");
    expect(router).toContain('message: "Este orçamento já foi convertido em pedido."');
    expect(router).toContain("const result = await db.transaction(async (tx) =>");
    expect(router).toContain("quotationId: input.id");
    expect(router).toContain("preProductionStatus: \"liberado_analise\"");
    expect(router).toContain("convertedOrderId: orderId");
  });

  it("limpa o vínculo e restaura o orçamento para aprovado antes da exclusão", () => {
    const router = read("server/ordersTrashRouter.ts");

    expect(router).toContain("async function unlinkQuotationForOrder");
    expect(router).toContain("orders.quotationId");
    expect(router).toContain("eq(quotations.convertedOrderId, orderId)");
    expect(router).toContain('set({ status: "aprovado", convertedOrderId: null } as any)');
    expect(router.indexOf("await unlinkQuotationForOrder(db, orderId);")).toBeLessThan(
      router.indexOf("await db.delete(orders).where(eq(orders.id, orderId));"),
    );
  });
});
