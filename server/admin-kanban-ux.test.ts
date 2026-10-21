import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminKanban.tsx"), "utf8");

describe("Kanban de produção administrativo", () => {
  it("exibe o estado de arte dentro do card operacional", () => {
    expect(source).toContain('{artState !== "none" && <ArtStateTag state={artState} />}');
    expect(source).toContain("Cliente aprovou a arte");
    expect(source).toContain("aria-busy={isUpdating}");
  });

  it("rotula busca, filtros de coluna e painel de detalhes", () => {
    expect(source).toContain('aria-label="Buscar por número do pedido"');
    expect(source).toContain('placeholder="Buscar por número do pedido ou cliente..."');
    expect(source).toContain('aria-label="Colunas visíveis do Kanban"');
    expect(source).toContain('aria-pressed={!hiddenCols.has(col.id)}');
    expect(source).toContain('aria-label="Detalhes do pedido selecionado"');
  });

  it("mantém busca e navegação na identidade rosa, mas usa cinza escuro no filtro selecionado", () => {
    expect(source).toContain("focus:ring-pink-300");
    expect(source).toContain("bg-gray-700 text-white border-gray-700 hover:bg-gray-800");
    expect(source).toContain("text-pink-600 hover:text-pink-700 underline");
  });

  it("confirma mudanças manuais de status antes de persistir", () => {
    expect(source).toContain("manualStatusChange");
    expect(source).toContain("Confirmar mudança de status?");
    expect(source).toContain("confirmManualStatusChange");
    expect(source).toContain("handleManualDrop");
  });

  it("exibe toda etapa operacional no Kanban sem depender da quitação financeira", () => {
    expect(source).toContain("kanbanColumns.some((column) => column.id === order.status)");
    expect(source).not.toContain('const operationalOrders = orders.filter((order) => order.paymentStatus === "pago")');
    expect(source).toContain('{ id: "analisando"');
    expect(source).toContain('{ id: "com_problemas"');
  });

  it("usa filtros retangulares sem bolinhas e remove ícones dos títulos das colunas", () => {
    expect(source).toContain('>\n          Todos\n        </button>');
    expect(source).not.toContain('Mostrar/ocultar:');
    expect(source).toContain('rounded-md border font-medium transition-colors');
    expect(source).toContain('bg-gray-700 text-white border-gray-700 hover:bg-gray-800');
    expect(source).not.toContain('<strong className="font-black">{byStatus[col.id].length}</strong>');
    expect(source).not.toContain('({byStatus[col.id].length})');
    expect(source).not.toContain('inline-block h-2 w-2 rounded-full');
    expect(source).toContain('<span className="text-gray-700 text-xs font-semibold leading-tight">{col.label}</span>');
    expect(source).not.toContain('{col.icon} {col.label}');
    expect(source).not.toContain('<span className="text-base">{col.icon}</span>');
  });

  it("usa cantos reduzidos nas tags de produção dentro dos cards", () => {
    expect(source).toContain('inline-flex w-fit items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold');
  });

  it("permite ordenar pelos prazos de entrega mais urgentes", () => {
    expect(source).toContain('"date" | "priority" | "deadline"');
    expect(source).toContain('<option value="deadline">Prazo de Entrega (Mais Urgentes)</option>');
    expect(source).toContain('const deadlineA = a.deliveryDeadline ?? Number.POSITIVE_INFINITY;');
    expect(source).toContain('const customerName = (o.deliveryFullName || o.guestName || "").toLowerCase();');
  });
});
