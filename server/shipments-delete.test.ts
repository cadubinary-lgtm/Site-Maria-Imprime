import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const router = readFileSync(resolve(root, "server/routers-logistics.ts"), "utf8");
const page = readFileSync(resolve(root, "client/src/pages/admin/ShipmentsManager.tsx"), "utf8");

describe("exclusão de pedidos internos da expedição", () => {
  it("restringe a mutation ao Superadmin e exige confirmação do contrato", () => {
    expect(router).toContain('input(z.object({ id: z.number(), confirmed: z.literal(true) }))');
    expect(router).toContain('ctx as any).adminUser?.role !== "superadmin"');
    expect(router).toContain('Apenas o Superadmin pode excluir expedições.');
  });

  it("limpa eventos vinculados antes de remover a expedição", () => {
    expect(router).toContain('db.delete(trackingEvents).where(eq(trackingEvents.shipmentId, input.id))');
    expect(router).toContain('db.delete(shipments).where(eq(shipments.id, input.id))');
  });

  it("exibe a lixeira apenas para Superadmin e pede confirmação explícita", () => {
    expect(page).toContain("const isSuperAdmin = adminUser?.role === 'superadmin';");
    expect(page).toContain("trpc.logistics.shipments.delete.useMutation()");
    expect(page).toContain("aria-label={`Excluir pedido interno ${shipment.orderNumber || shipment.orderId}`}");
    expect(page).toContain("Confirmar exclusão");
    expect(page).toContain("confirmed: true");
  });
});
