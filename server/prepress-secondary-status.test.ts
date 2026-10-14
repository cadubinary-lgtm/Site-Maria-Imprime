import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const page = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");
const router = readFileSync(resolve(process.cwd(), "server/routers.ts"), "utf8");
const detail = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");

describe("segunda tag da fila de Pré-Impressão", () => {
  it("mapeia o status interno selecionado para uma tag neutra", () => {
    expect(page).toContain('aguardando_reenvio_arquivo: "Aguardando Reenvio do Cliente"');
    expect(page).toContain('nova_arte_reenviada: "Nova arte recebida"');
    expect(page).toContain('return status ? PREPRESS_ITEM_STATUS_LABELS[status] ?? status : null');
    expect(page).toContain('className="rounded-md bg-gray-100 text-gray-700"');
  });

  it("retorna os itens com status junto à lista e invalida a fila após salvar", () => {
    expect(router).toContain('preProductionStatus: orderItems.preProductionStatus');
    expect(router).toContain('prepressItems: itemsByOrder.get(order.id) ?? []');
    expect(detail).toContain('utils.admin.getAllOrders.invalidate()');
    expect(page).toContain('refetchInterval: 3 * 1000');
  });
});
