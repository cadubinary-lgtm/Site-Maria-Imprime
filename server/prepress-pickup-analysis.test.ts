import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectFile = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("Pré-Impressão para pagamento na retirada", () => {
  it("mantém elegíveis pedidos já encaminhados para Analisando, mesmo antes do recebimento", () => {
    const prepressScreen = projectFile("client/src/lib/prepressIndicators.ts");
    const orderRouter = projectFile("server/routers.ts");

    expect(prepressScreen).toContain('const operationallyReleased = ["analisando", "com_problemas", "em_producao"].includes(order.status ?? "");');
    expect(prepressScreen).toContain('order.paymentStatus === "pago" || operationallyReleased');
    expect(orderRouter).toContain('const isOperationallyReleased = ["analisando", "com_problemas", "em_producao"].includes(order.orderStatus ?? "");');
    expect(orderRouter).toContain('order.paymentStatus === "pago" || isOperationallyReleased');
  });
});
