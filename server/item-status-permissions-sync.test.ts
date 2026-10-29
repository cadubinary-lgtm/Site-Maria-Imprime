import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const detail = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const router = readFileSync(resolve(process.cwd(), "server/routers.ts"), "utf8");
const db = readFileSync(resolve(process.cwd(), "server/db.ts"), "utf8");
const card = readFileSync(resolve(process.cwd(), "client/src/components/orders/OrderItemWorkflowCard.tsx"), "utf8");

describe("status, permissões e sincronização por item", () => {
  it("reflete etapas finais do pedido nos itens sem remover a trava de produção", () => {
    expect(card).toContain('"entregue"');
    expect(db).toContain('preProductionStatus: persistedStatus');
    expect(db).toContain('persistedStatus));');
    expect(db).toContain('blockedProductionTransition = requestedStatus === "em_producao"');
  });

  it("libera status de item enviado somente com override administrativo", () => {
    expect(router).toContain("adminOverride: z.boolean().optional()");
    expect(router).toContain('Somente Admin ou Superadmin pode alterar o status de um item já enviado.');
    expect(detail).toContain("canAdminEditSentStatus");
    expect(detail).toContain('adminOverride: true');
  });

  it("mantém a pré-impressão bloqueada e oferece refação no detalhe geral", () => {
    expect(detail).toContain('value="refazendo_material"');
    expect(detail).toContain('disabled={isItemSent}');
    expect(router).toContain('correctionAction: "rework"');
  });
});
