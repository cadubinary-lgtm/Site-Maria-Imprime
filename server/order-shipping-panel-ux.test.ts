import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const panelSource = readFileSync(resolve(import.meta.dirname, "../client/src/components/orders/OrderShippingPanel.tsx"), "utf8");
const detailSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");

describe("painel de logística e entrega", () => {
  it("interpreta frete zero como grátis e preserva a estimativa quando disponível", () => {
    expect(panelSource).toContain("const shippingAmount = Number(shippingPrice ?? 0)");
    expect(panelSource).toContain('shippingAmount > 0');
    expect(panelSource).toContain("shippingEstimatedDays !== 1");
    expect(panelSource).toContain("Grátis (R$ 0,00)");
  });

  it("exibe dados reais de método, destinatário e endereço de forma semântica", () => {
    expect(panelSource).toContain("Método de entrega");
    expect(panelSource).toContain("Frete");
    expect(panelSource).toContain("Local de retirada");
    expect(panelSource).toContain("Avenida Antonio Ferreira dos Santos, 651 — Braga - Cabo Frio - RJ");
    expect(panelSource).toContain("Grátis (R$ 0,00)");
    expect(panelSource).toContain('aria-label="Endereço de entrega"');
    expect(panelSource).toContain("deliveryFullName");
    expect(panelSource).toContain("O endereço de entrega ainda não foi informado no pedido.");
  });

  it("mantém o grid original e separa o protocolo abaixo do local", () => {
    expect(panelSource).toContain("<Truck");
    expect(panelSource).toContain("<DollarSign");
    expect(panelSource).toContain('<MapPin className="h-3.5 w-3.5 flex-shrink-0 text-emerald-500"');
    expect(panelSource).toContain("bg-gray-50");
    expect(panelSource).toContain("font-semibold text-gray-900");
    expect(panelSource).toContain("Retirado por:");
    expect(panelSource).toContain("Entregue por:");
    expect(panelSource).toContain("Entregue em:");
    expect(panelSource).toContain('import { formatCpf } from "@/lib/inputMasks"');
    expect(panelSource).toContain("formatCpf(protocol.cpf)");
    expect(panelSource).toContain("PROTOCOLO DE ENTREGA");
    expect(panelSource).toContain("ClipboardCheck");
    expect(panelSource).toContain("border-t border-gray-100");
    expect(panelSource).not.toContain("bg-neutral-50");
    expect(panelSource).toContain("space-y-2");
  });

  it("recebe os dados logísticos disponíveis nos detalhes administrativos", () => {
    expect(detailSource).toContain("shippingLabel={o.shippingLabel}");
    expect(detailSource).toContain("shippingEstimatedDays={o.shippingEstimatedDays}");
    expect(detailSource).toContain("deliveryFullName={o.deliveryFullName}");
  });
});
