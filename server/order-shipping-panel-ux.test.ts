import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const panelSource = readFileSync(resolve(import.meta.dirname, "../client/src/components/orders/OrderShippingPanel.tsx"), "utf8");
const detailSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");

describe("painel de logística e entrega", () => {
  it("interpreta frete zero como grátis e preserva a estimativa quando disponível", () => {
    expect(panelSource).toContain("const shippingAmount = Number(shippingPrice ?? 0)");
    expect(panelSource).toContain('shippingAmount > 0');
    expect(panelSource).toContain("previsão: até {shippingEstimatedDays}");
  });

  it("exibe dados reais de método, destinatário e endereço de forma semântica", () => {
    expect(panelSource).toContain('title="Método de Entrega:"');
    expect(panelSource).toContain('title="Frete:"');
    expect(panelSource).toContain('title="Local de Retirada:"');
    expect(panelSource).toContain("Grátis (R$ 0,00)");
    expect(panelSource).toContain('aria-label="Endereço de entrega"');
    expect(panelSource).toContain("deliveryFullName");
    expect(panelSource).toContain("O endereço de entrega ainda não foi informado no pedido.");
  });

  it("remove ícones das linhas principais e mantém o protocolo em faixas neutras", () => {
    expect(panelSource).not.toContain("<Truck");
    expect(panelSource).not.toContain("<DollarSign");
    expect(panelSource).not.toContain("<MapPin");
    expect(panelSource).toContain("bg-neutral-50 px-4 py-3");
    expect(panelSource).toContain("font-bold text-gray-800");
    expect(panelSource).toContain("Retirado por:");
    expect(panelSource).toContain("Entregue por:");
    expect(panelSource).toContain("Entregue em:");
    expect(panelSource).toContain("space-y-2");
  });

  it("recebe os dados logísticos disponíveis nos detalhes administrativos", () => {
    expect(detailSource).toContain("shippingLabel={o.shippingLabel}");
    expect(detailSource).toContain("shippingEstimatedDays={o.shippingEstimatedDays}");
    expect(detailSource).toContain("deliveryFullName={o.deliveryFullName}");
  });
});
