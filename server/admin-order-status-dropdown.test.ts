import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const newOrdersSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/NewOrders.tsx"), "utf8");
const ordersSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrders.tsx"), "utf8");
const dbSource = readFileSync(resolve(import.meta.dirname, "./db.ts"), "utf8");
const routersSource = readFileSync(resolve(import.meta.dirname, "./routers.ts"), "utf8");

describe("dropdown de status do detalhe do pedido", () => {
  it("renderiza as opções sem os ícones do catálogo de status", () => {
    expect(source).toContain('label: cfg.label');
    expect(source).not.toContain('label: `${cfg.icon} ${cfg.label}`');
    expect(source).toContain("STATUS_OPTIONS.map");
    expect(source).toContain("SelectItem");
  });

  it("preserva os valores usados pela atualização do pedido", () => {
    expect(source).toContain("value,");
    expect(source).toContain("updateMutation.mutateAsync");
  });

  it("exige confirmação antes de alterar manualmente o status", () => {
    expect(source).toContain("manualStatusConfirmationOpen");
    expect(source).toContain("Confirmar mudança de status?");
    expect(source).toContain("confirmManualStatusUpdate");
    expect(source).toContain("setManualStatusConfirmationOpen(true)");
  });

  it("oferece o gatilho Liberado para análise sem poluir o dropdown", () => {
    expect(source).toContain('{ value: "liberado_para_analise", label: "Liberado para análise" }');
    expect(routersSource).toContain('"liberado_para_analise", "analisando"');
    expect(source.indexOf('value === "analisando"')).toBeLessThan(source.indexOf('value: "liberado_para_analise"'));
  });

  it("converte o gatilho para Analisando antes de persistir e registrar o histórico", () => {
    expect(dbSource).toContain('const persistedStatus = status === "liberado_para_analise" ? "analisando" : status;');
    expect(dbSource).toContain("status: persistedStatus as any");
    expect(dbSource).toContain("newStatus: persistedStatus as any");
    expect(dbSource).toContain("statusLabels[persistedStatus]");
  });

  it("mantém badges e tags operacionais em texto puro nas telas administrativas", () => {
    expect(newOrdersSource).toContain("{statusCfg.label}");
    expect(newOrdersSource).not.toContain("{statusCfg.icon} {statusCfg.label}");
    expect(newOrdersSource).not.toContain("icon: \"");
    expect(newOrdersSource).not.toContain("🏪 Retirada na Loja");
    expect(ordersSource).toContain("className={`mt-1 text-[10px] ${sc.color}`}>{sc.label}</Badge>");
    expect(ordersSource).toContain("className={`${sc.color} text-xs`}>{sc.label}</Badge>");
    expect(ordersSource).not.toContain("ORDER_STATUS[opt.id]?.icon");
    expect(ordersSource).not.toContain("{sc.icon} </span>{sc.label}");
    expect(source).toContain("className={`${sc.color} text-base px-4 py-2`}>{sc.label}</Badge>");
    expect(source).not.toContain("{sc.icon} {sc.label}");
    expect(source).not.toContain("<current.icon");
  });
});
