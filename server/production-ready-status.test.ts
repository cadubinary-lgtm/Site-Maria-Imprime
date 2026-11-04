import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const routerSource = readFileSync(resolve(root, "server/routers.ts"), "utf8");
const productionSource = readFileSync(resolve(root, "client/src/pages/admin/AdminStatusProducao.tsx"), "utf8");
const customerSource = readFileSync(resolve(root, "client/src/pages/cliente/OrderDetailPage.tsx"), "utf8");
const orderDetailSource = readFileSync(resolve(root, "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");

describe("status pronto por item após acabamento", () => {
  it("deriva retirada ou envio pelo modo da compra e só promove o macro quando todos estão prontos", () => {
    expect(routerSource).toContain('const isPickupOrder = order?.shippingMethod === "pickup" || order?.shippingMethod === "retirada" || !order?.deliveryStreet;');
    expect(routerSource).toContain('const readyItemStatus = isPickupOrder ? "pronto_retirada" : "pronto_entrega";');
    expect(routerSource).toContain('const allItemsReady = itemStatuses.length > 0 && itemStatuses.every((item) => item.preProductionStatus === readyItemStatus);');
    expect(routerSource).toContain('nextOrderStatus = allItemsReady ? readyItemStatus : allItemsInProduction ? "em_producao" : "analisando";');
  });

  it("mantém o item pronto na fila de etiquetas e usa o rótulo Pronto para envio", () => {
    expect(productionSource).toContain('["acabamento_finalizado", "pronto_entrega", "pronto_retirada"].includes(item.preProductionStatus)');
    expect(productionSource).toContain('pronto_entrega: "Pronto para envio"');
    expect(customerSource).toContain('pronto_entrega: "Pronto para envio"');
    expect(orderDetailSource).toContain('["pronto_entrega", "Pronto para envio"]');
  });
});
