import { describe, expect, it } from "vitest";
import { deriveCustomerOrderStatus } from "./db";

type SimItem = {
  id: number;
  preProductionStatus: string;
  correctionAction: string | null;
  expeditionStatus: string | null;
};

const macro = (status: string, items: SimItem[]) => deriveCustomerOrderStatus(status, items);

function sendToProduction(item: SimItem) {
  item.preProductionStatus = "em_producao";
  if (item.correctionAction === "rework") item.correctionAction = "reworked";
}

function setExpedition(item: SimItem, status: "pronto_retirada" | "em_transporte" | "entregue") {
  item.expeditionStatus = status;
}

describe("workflow ponta a ponta de pedido multi-item", () => {
  it("percorre análise, produção, refação individual e entrega final sem cruzar itens", () => {
    const items: SimItem[] = [
      { id: 1, preProductionStatus: "liberado_analise", correctionAction: null, expeditionStatus: null },
      { id: 2, preProductionStatus: "liberado_analise", correctionAction: null, expeditionStatus: null },
      { id: 3, preProductionStatus: "liberado_analise", correctionAction: null, expeditionStatus: null },
    ];
    let orderStatus = "analisando";

    // Cada envio é individual; o pedido só entra em produção quando o terceiro item é enviado.
    sendToProduction(items[0]);
    orderStatus = macro(orderStatus, items);
    expect(orderStatus).toBe("analisando");
    expect(items.map((item) => item.preProductionStatus)).toEqual(["em_producao", "liberado_analise", "liberado_analise"]);

    sendToProduction(items[1]);
    orderStatus = macro(orderStatus, items);
    expect(orderStatus).toBe("analisando");

    sendToProduction(items[2]);
    orderStatus = macro(orderStatus, items);
    expect(orderStatus).toBe("em_producao");

    // A expedição parcial não promove o pedido inteiro.
    items[0].preProductionStatus = "acabamento_finalizado";
    setExpedition(items[0], "em_transporte");
    expect(macro(orderStatus, items)).toBe("em_producao");

    // O Admin reabre exatamente o item 2; os itens 1 e 3 permanecem intocados.
    items[1].preProductionStatus = "refazendo_material";
    items[1].correctionAction = "rework";
    items[1].expeditionStatus = "aguardando_expedicao";
    orderStatus = macro(orderStatus, items);
    expect(orderStatus).toBe("em_producao");
    expect(items[0]).toMatchObject({ id: 1, preProductionStatus: "acabamento_finalizado", expeditionStatus: "em_transporte" });
    expect(items[2]).toMatchObject({ id: 3, preProductionStatus: "em_producao", correctionAction: null });
    expect(items[1]).toMatchObject({ id: 2, preProductionStatus: "refazendo_material", correctionAction: "rework" });

    // O item refeito só volta ao chão de fábrica após novo envio pela Pré-impressão.
    sendToProduction(items[1]);
    expect(items[1]).toMatchObject({ id: 2, preProductionStatus: "em_producao", correctionAction: "reworked" });
    expect(macro(orderStatus, items)).toBe("em_producao");

    // Todos os itens concluem a expedição; somente agora o status macro vira Entregue.
    items.forEach((item) => {
      item.preProductionStatus = "acabamento_finalizado";
      setExpedition(item, "entregue");
    });
    orderStatus = macro(orderStatus, items);
    expect(orderStatus).toBe("entregue");
    expect(items.every((item) => item.expeditionStatus === "entregue")).toBe(true);
    expect(items.find((item) => item.id !== 2)?.correctionAction).toBeNull();
    expect(items.find((item) => item.id === 2)?.correctionAction).toBe("reworked");
  });
});
