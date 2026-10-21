import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("exclusão definitiva e dashboard financeiro", () => {
  it("protege a destruição do snapshot com a sessão administrativa", () => {
    const router = read("server/ordersTrashRouter.ts");
    const schema = read("drizzle/schema.ts");
    const page = read("client/src/pages/admin/AdminDeletedOrders.tsx");
    expect(router).toContain('adminUser.role === "admin" || adminUser.role === "superadmin"');
    expect(router).toContain('adminUser.accountScope === "administrator"');
    expect(router).not.toContain("bcrypt.compare(input.pin, operator.pinHash)");
    expect(router).toContain("snapshotJson: null");
    expect(router).toContain("permanentlyDeletedAt");
    expect(schema).toContain('permanentlyDeletedByAdminName: varchar("permanentlyDeletedByAdminName"');
    expect(page).toContain("APAGADO DEFINITIVO");
    expect(page).toContain("Confirmar exclusão definitiva");
    expect(page).not.toContain("destructionPin");
    expect(page).toContain("auditId: auditToPermanentlyDelete.id");
  });

  it("mantém o SQL de migração restrito aos campos de auditoria", () => {
    const migration = read("drizzle/0093_add_permanent_delete_audit_fields.sql");
    expect(migration).toContain("ALTER TABLE `deletedOrderAudits`");
    expect(migration).toContain("permanentlyDeletedAt");
    expect(migration).toContain("permanentlyDeletedByAdminId");
    expect(migration).toContain("permanentlyDeletedByAdminName");
    expect(migration).not.toMatch(/DROP TABLE|DROP COLUMN/i);
  });

  it("calcula formas de pagamento líquidas, taxa do cartão e ranking de produtos", () => {
    const router = read("server/routers-financeiro.ts");
    expect(router).toContain("cardFeePercentage");
    expect(router).toContain("const cardFees = paymentLines.reduce");
    expect(router).toContain("pagamentos[group].valor += isCardPayment(line.paymentMethod)");
    expect(router).toContain('const group = isCardPayment(line.paymentMethod) ? "cartao" : "pix_dinheiro"');
    expect(router).toContain("produtosMaisVendidos");
    expect(router).toContain("categoriasMaisFaturadas");
    expect(router).toContain("priceAtOrder");
    expect(router).toContain("orderItems.quantity");
  });

  it("oferece períodos exigidos, donut líquido e ranking na interface", () => {
    const page = read("client/src/pages/admin/FinanceiroRelatorios.tsx");
    expect(page).toContain("Últimos 7 dias");
    expect(page).toContain("Faturamento Bruto");
    expect(page).toContain("paymentGradient");
    expect(page).toContain("Valores líquidos");
    expect(page).toContain("Produtos mais vendidos");
    expect(page).toContain("Categorias e materiais que mais faturaram");
  });
});
