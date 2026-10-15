import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dialog = readFileSync(resolve(root, "client/src/components/orders/DeliveryConfirmationDialog.tsx"), "utf8");
const page = readFileSync(resolve(root, "client/src/pages/admin/FinanceiroRelatorioEntregas.tsx"), "utf8");
const router = readFileSync(resolve(root, "server/routers-financeiro.ts"), "utf8");
const app = readFileSync(resolve(root, "client/src/App.tsx"), "utf8");
const layout = readFileSync(resolve(root, "client/src/components/AdminLayout.tsx"), "utf8");

describe("relatório de entregas e protocolo", () => {
  it("aplica máscara visual de CPF sem validação matemática", () => {
    expect(dialog).toContain("function formatCpf");
    expect(dialog).toContain("setCpf(formatCpf(event.target.value))");
    expect(dialog).not.toContain("validateCpf");
  });

  it("consulta entregas confirmadas pelo histórico e filtra o recebedor", () => {
    expect(router).toContain("getRelatorioEntregas");
    expect(router).toContain('eq(orderStatusHistory.newStatus, "entregue")');
    expect(router).toContain("responsibleName.toLowerCase().includes(search)");
    expect(router).toContain("deliveredBy.toLowerCase().includes(search)");
    expect(router).toContain("JSON.parse(order.deliveryProtocol)");
  });

  it("expõe os filtros e as seis colunas da auditoria", () => {
    expect(page).toContain("Intervalo Personalizado");
    expect(page).toContain("Buscar por nome do responsável / recebedor");
    for (const label of ["Pedido", "Tipo", "Retirado por:", "Entregue por:", "Documento", "Relação", "Data/Hora"]) {
      expect(page).toContain(`>${label}</th>`);
    }
  });

  it("registra a rota e o item no menu administrativo", () => {
    expect(app).toContain('/admin/financeiro/relatorio-entregas');
    expect(layout).toContain('label: "Relatório de Entregas"');
  });
});
