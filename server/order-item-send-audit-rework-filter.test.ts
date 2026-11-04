import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const card = readFileSync(resolve(root, "client/src/components/orders/OrderItemWorkflowCard.tsx"), "utf8");
const ordersPage = readFileSync(resolve(root, "client/src/pages/admin/AdminOrders.tsx"), "utf8");
const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");

describe("auditoria de envio e filtro de refações", () => {
  it("exibe operador e data/hora do envio no cartão compartilhado", () => {
    expect(card).toContain("trpc.checkout.getOrderItemLogs.useQuery");
    expect(card).toContain('includes("iniciou produção")');
    expect(card).toContain("production-send-audit");
    expect(card).toContain("operatorName");
    expect(card).toContain('toLocaleString("pt-BR")');
  });

  it("mantém o estado de refação disponível na listagem geral", () => {
    expect(router).toContain("correctionAction: orderItems.correctionAction");
    expect(ordersPage).toContain('useState(() => new URLSearchParams(window.location.search).get("rework") === "1")');
    expect(ordersPage).toContain('["rework", "reworked"].includes');
    expect(ordersPage).toContain('item.preProductionStatus === "refazendo_material"');
  });

  it("oferece filtro clicável com persistência na URL", () => {
    expect(ordersPage).toContain("Pedidos em Reprodução");
    expect(ordersPage).toContain('params.set("rework", "1")');
    expect(ordersPage).toContain('params.delete("rework")');
    expect(ordersPage).toContain("aria-pressed={showReworks}");
    expect(ordersPage).toContain('w-[182px] bg-amber-600 text-white');
    expect(ordersPage).toContain('w-[182px] border-[#d6d6d6] bg-white text-black');
  });

  it("filtra somente refações de material ativas ou já reprocessadas", () => {
    expect(ordersPage).toContain('["rework", "reworked"].includes');
    expect(ordersPage).toContain('item.preProductionStatus === "refazendo_material"');
    expect(ordersPage).not.toContain('item.correctionAction === "resend" || item.preProductionStatus === "com_problemas"');
  });
});
