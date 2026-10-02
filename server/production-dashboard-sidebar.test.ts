import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(process.cwd(), "client/src/components/AdminLayout.tsx"), "utf8");
const orderDetailSource = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const routerSource = readFileSync(resolve(process.cwd(), "server/routers.ts"), "utf8");

describe("badges da linha de produção", () => {
  it("mostra contagens específicas nos subitens de Pré-Impressão", () => {
    expect(source).toContain("trpc.admin.getPrepressMenuIndicators.useQuery");
    expect(source).toContain('label: "Aguardando Liberação", href: "/admin/pre-impressao?status=aguardando_liberacao_comercial", badge: prepressIndicators?.aguardandoLiberacaoComercial || undefined');
    expect(source).toContain('label: "Analisando", href: "/admin/pre-impressao?status=liberado_analise", badge: prepressIndicators?.liberadoParaAnalise || undefined');
    expect(source).toContain('label: "Nova Arte Recebida", href: "/admin/pre-impressao?status=nova_arte_reenviada", badge: prepressIndicators?.novaArteRecebida || undefined');
    expect(source).toContain('label: "Arte Final Aprovada", href: "/admin/pre-impressao?status=arte_final_aprovada", badge: prepressIndicators?.arteFinalAprovada || undefined');
    expect(source).not.toContain('label: "Pré-Impressão",\n            badge:');
    expect(source).toContain('label: "Status de Produção",\n            children:');
    expect(source).not.toContain('label: "Status de Produção",\n            badge:');
    expect(source).toContain('{ ...ADMIN_DASHBOARD_LINKS.production, icon: <LayoutDashboard className="w-4 h-4" /> },');
  });

  it("conta pedidos ativos pelo status efetivo exibido na Pré-Impressão", () => {
    expect(routerSource).toContain("getPrepressMenuIndicators: adminAnyProcedure.query");
    expect(routerSource).toContain("paymentStatus: orders.paymentStatus");
    expect(routerSource).toContain("const activePrepressOrders = orderRows.filter");
    expect(routerSource).toContain("const effectiveStatus");
    expect(routerSource).toContain('order.orderStatus === "analisando"');
    expect(routerSource).toContain('effectiveStatus(order) === "liberado_analise"');
    expect(routerSource).toContain('eq(orderItems.preProductionStatus, "nova_arte_reenviada")');
    expect(routerSource).toContain("novaArteRecebida: ordersWithNewArt.size");
    expect(routerSource).toContain("effectiveStatus(order))).length");
    expect(routerSource).not.toContain("const activePrepressItems = itemRows.filter");
  });

  it("atualiza os indicadores ao alterar a pré-impressão, iniciar produção ou mudar o pedido", () => {
    expect(orderDetailSource.match(/utils\.admin\.getAllOrders\.invalidate\(\);/g)?.length).toBeGreaterThanOrEqual(2);
    expect(orderDetailSource.match(/utils\.admin\.getPrepressMenuIndicators\.invalidate\(\);/g)?.length).toBeGreaterThanOrEqual(3);
  });
});
