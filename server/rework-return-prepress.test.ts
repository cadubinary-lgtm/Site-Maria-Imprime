import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
const prepress = readFileSync(resolve(root, "client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");
const detail = readFileSync(resolve(root, "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const email = readFileSync(resolve(root, "server/emailService.ts"), "utf8");
const expedition = readFileSync(resolve(root, "server/expeditionRouter.ts"), "utf8");
const label = readFileSync(resolve(root, "client/src/lib/expeditionLabel.ts"), "utf8");
const customerDetail = readFileSync(resolve(root, "client/src/pages/cliente/OrderDetailPage.tsx"), "utf8");

describe("rework item return flow", () => {
  it("reopens only the selected item and returns it to analysis", () => {
    expect(router).toContain('const isRework = input.preProductionStatus === "refazendo_material"');
    expect(router).toContain('preProductionStatus: isRework ? "refazendo_material" : input.preProductionStatus');
    expect(router).toContain('correctionAction: "rework"');
    expect(router).toContain('reprintRequired: true');
    expect(router).toContain('status: "em_producao"');
    expect(router).toContain('where(eq(orderItemsT.id, input.orderItemId))');
  });

  it("keeps reworked items visible in the prepress workflow and labels them", () => {
    expect(db).toContain("workflow_items.correctionAction = 'rework'");
    expect(prepress).toContain('item.correctionAction === "rework"');
    expect(prepress).toContain('Refazer Material');
  });

  it("uses Refazer Material in the admin select and sends the item-specific notice", () => {
    expect(detail).toContain('value="refazendo_material"');
    expect(detail).toContain("Refazer Material");
    expect(email).toContain("sendMaterialReworkEmail");
    expect(email).toContain("O restante dos seus itens segue o fluxo normal de entrega!");
    expect(router).toContain('emailType: "other"');
  });

  it("keeps the selected item marked after it is sent again", () => {
    expect(router).toContain('correctionAction: targetItemBefore.correctionAction === "rework" ? "reworked" : null');
    expect(router).toContain('reprintRequired: Boolean(targetItemBefore.reprintRequired) || targetItemBefore.correctionAction === "rework"');
    expect(router).toContain('reprintRequired: orderItems.reprintRequired');
    expect(db).toContain('reprintRequired: orderItems.reprintRequired');
    expect(expedition).toContain("correctionAction: orderItems.correctionAction");
    expect(label).toContain('item.correctionAction === "reworked"');
    expect(label).toContain("MATERIAL REFEITO");
  });

  it("renders a dedicated prepress section for rework items", () => {
    expect(prepress).toContain("Refazer Material / Pronto para iniciar a produção");
    expect(prepress).toContain("Abrir item para enviar");
    expect(prepress).toContain("reworkItems");
    expect(router).toContain("workflow_items.preProductionStatus IN");
    expect(router).toContain("refazendo_material");
  });

  it("does not expose finished or reworked items in the normal prepress queue", () => {
    expect(prepress).not.toMatch(/const PREPRESS_ITEM_STATUSES[\s\S]{0,500}"em_producao"/);
    expect(prepress).toContain('item.correctionAction !== "reworked"');
    expect(router).toContain('item.correctionAction !== "reworked"');
    expect(router).toContain('normalPrepressStatuses');
    expect(router).toContain('!ordersWithActiveRework.has(order.orderId)');
    expect(prepress).toContain('const normalItems = (order.prepressItems ?? []).filter');
    expect(router).not.toContain('eq(orderItems.preProductionStatus, "em_producao"),');
  });

  it("asks for explicit confirmation and keeps the approved preview query alive after production", () => {
    expect(detail).toContain("showReworkConfirm");
    expect(detail).toContain("Confirmar Refazer Material");
    expect(detail).toContain('refetchOnMount: "always"');
    expect(label).toContain("deliveryStreet");
    expect(label).toContain("Entrega:");
    expect(detail).toContain("setShowProductionConfirm(true)");
    expect(router).toContain("Arte final preservada automaticamente no envio para produção.");
    expect(customerDetail).toContain("item.approvedArtPreviewUrl ?? item.artFileUrl");
    expect(expedition).toContain("approvedArtPreviewUrl: latestApprovedPreviewByItem.get(row.orderItemId) ?? null");
  });

  it("keeps the admin rework control enabled for repeated cycles in the focused production view", () => {
    expect(detail).toContain("canAdminEditSentStatus = false");
    expect(detail).toContain("canAdminEditSentStatus={!sellerMode && Boolean(adminUser && [\"admin\", \"superadmin\"].includes(adminUser.role) && adminUser.accountScope !== \"operator\")}");
    expect(detail).toContain("disabled={isItemSent} canAdminEditSentStatus={canAdminEditSentStatus}");
    expect(detail).toContain('if (v === "refazendo_material" && canAdminEditSentStatus)');
  });
});
