import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const projectRoot = resolve(__dirname, "..");
const read = (file: string) => readFileSync(resolve(projectRoot, file), "utf8");

describe("cancelamento auditável e carrinho mobile", () => {
  it("mantém o contrato obrigatório de auditoria do estorno", () => {
    const router = read("server/routers.ts");
    const db = read("server/db.ts");
    const schema = read("drizzle/schema.ts");

    expect(router).toContain("refundMethod: z.enum([\"pix\", \"cartao_credito\", \"dinheiro\", \"credito_loja\"])");
    expect(router).toContain("transactionCode: z.string().trim().min(1)");
    expect(router).toContain("reason: z.string().trim().min(1)");
    expect(db).toContain("orderRefundAudits");
    expect(db).toContain('entryType: "expense"');
    expect(schema).toContain('mysqlTable("orderRefundAudits"');
  });

  it("não permite cancelar sem código e motivo no modal", () => {
    const detail = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(detail).toContain('if (newStatus === "cancelado")');
    expect(detail).toContain("!refundTransactionCode.trim() || !refundReason.trim()");
    expect(detail).toContain("Confirmar cancelamento e estorno");
    expect(detail).toContain('value="cartao_credito"');
    expect(detail).toContain('value="credito_loja"');
  });

  it("fecha o drawer mobile com o botão voltar e preserva o desktop", () => {
    const cart = read("client/src/components/CartSidePanel.tsx");
    expect(cart).toContain('window.addEventListener("popstate", handleBrowserBack)');
    expect(cart).toContain("window.history.pushState");
    expect(cart).toContain("top-[52px]");
    expect(cart).toContain("lg:static");
  });
});
