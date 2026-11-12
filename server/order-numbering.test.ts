import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { formatOrderNumber } from "./db";

describe("numeração pública de pedidos", () => {
  it("formata a sequência com prefixo O.S. e pelo menos quatro dígitos", () => {
    expect(formatOrderNumber(1001)).toBe("O.S. 1001");
    expect(formatOrderNumber(1042)).toBe("O.S. 1042");
    expect(formatOrderNumber(10000)).toBe("O.S. 10000");
    expect(() => formatOrderNumber(0)).toThrow();
  });

  it("usa o contador transacional em checkout, pedidos comerciais e conversão de orçamento", () => {
    const dbSource = readFileSync("server/db.ts", "utf8");
    const checkoutSource = readFileSync("server/routers.ts", "utf8");
    const sellersSource = readFileSync("server/sellersRouter.ts", "utf8");
    const quotationsSource = readFileSync("server/quotationsRouter.ts", "utf8");

    expect(dbSource).toContain("SELECT nextOsNumber FROM companySettings WHERE id = 1 FOR UPDATE");
    expect(dbSource).toContain("UPDATE companySettings SET nextOsNumber = ${current + 1} WHERE id = 1");
    expect(dbSource).toContain("const orderNumber = await allocateNextOrderNumber(db);");
    expect(dbSource).toContain("${orderNumber},");
    expect(checkoutSource).toContain("const orderId = await createOrderFromCart(orderPayload);");
    expect(checkoutSource).not.toContain("PD-${Date.now()}-${Math.floor(Math.random() * 1000)}");
    expect(sellersSource).toContain("const orderNumber = await allocateNextOrderNumber(db);");
    expect(quotationsSource).toContain("const orderNumber = await allocateNextOrderNumber(db);");
  });
});
