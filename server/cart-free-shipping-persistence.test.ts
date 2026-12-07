import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import type { SQL } from "drizzle-orm";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  drizzle: vi.fn(),
}));

// Replace the connection factory entirely: no mysql2 connection or real DB is used.
vi.mock("drizzle-orm/mysql2", () => ({ drizzle: mocks.drizzle }));

import { getCartByUser, updateCartItemDetails } from "./db";

type ShippingSnapshot = {
  freeShippingRules: string | null;
  globalFreeShippingEligible: boolean | number | "0" | "1" | null | undefined;
};
type CapturedQuery = ReturnType<MySqlDialect["sqlToQuery"]>;

const dialect = new MySqlDialect();
const owners = [
  { name: "usuário", userId: 42, sessionId: null, column: "userId", value: 42 },
  { name: "sessão", userId: null, sessionId: "guest-cart", column: "sessionId", value: "guest-cart" },
] as const;
let queries: CapturedQuery[];

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "mock://cart-free-shipping-test");
  queries = [];
  mocks.drizzle.mockReturnValue({ execute: mocks.execute });
  mocks.execute.mockReset();
  mocks.execute.mockImplementation(async (statement: SQL) => {
    queries.push(dialect.sqlToQuery(statement));
    return [[], []];
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function normalizedSql(query: CapturedQuery): string {
  return query.sql.replace(/\s+/g, " ").trim();
}

// Evaluate only the COALESCE projections emitted by the real helper against
// fixtures. This tiny executor uses the captured SQL, not duplicated helper SQL.
function projectShipping(sql: string, snapshot: ShippingSnapshot, product: ShippingSnapshot) {
  const resolve = (field: keyof ShippingSnapshot) => {
    const expression = sql.match(new RegExp(`COALESCE\\(([^()]*)\\) as ${field}\\b`, "i"));
    expect(expression, `projeção ${field}`).not.toBeNull();
    const values = expression![1].split(",").map((part) => {
      const token = part.trim();
      if (token.startsWith("ci.")) return snapshot[token.slice(3) as keyof ShippingSnapshot];
      if (token.startsWith("p.")) return product[token.slice(2) as keyof ShippingSnapshot];
      if (token === "true") return true;
      if (token === "'{}'") return "{}";
      throw new Error(`Expressão não suportada pelo executor mock: ${token}`);
    });
    return values.find((value) => value !== null && value !== undefined) ?? null;
  };
  return {
    freeShippingRules: resolve("freeShippingRules"),
    globalFreeShippingEligible: resolve("globalFreeShippingEligible"),
  };
}

const readCases = [
  {
    name: "snapshot NULL recupera as regras do produto e sua inelegibilidade",
    snapshot: { freeShippingRules: null, globalFreeShippingEligible: null },
    product: { freeShippingRules: '{"minValue":200}', globalFreeShippingEligible: false },
    expected: { freeShippingRules: '{"minValue":200}', globalFreeShippingEligible: false },
  },
  {
    name: "snapshot e produto NULL usam os defaults finais",
    snapshot: { freeShippingRules: null, globalFreeShippingEligible: null },
    product: { freeShippingRules: null, globalFreeShippingEligible: null },
    expected: { freeShippingRules: "{}", globalFreeShippingEligible: true },
  },
  {
    name: "snapshot explícito '{}' e false prevalece sobre produto diferente",
    snapshot: { freeShippingRules: "{}", globalFreeShippingEligible: false },
    product: { freeShippingRules: '{"minValue":200}', globalFreeShippingEligible: true },
    expected: { freeShippingRules: "{}", globalFreeShippingEligible: false },
  },
  {
    name: "snapshot JSON e true prevalece sobre produto diferente",
    snapshot: { freeShippingRules: '{"minValue":90}', globalFreeShippingEligible: true },
    product: { freeShippingRules: "{}", globalFreeShippingEligible: false },
    expected: { freeShippingRules: '{"minValue":90}', globalFreeShippingEligible: true },
  },
  {
    name: "zero MySQL explícito é preservado como false, não recebe fallback",
    snapshot: { freeShippingRules: "{}", globalFreeShippingEligible: 0 },
    product: { freeShippingRules: '{"minValue":200}', globalFreeShippingEligible: 1 },
    expected: { freeShippingRules: "{}", globalFreeShippingEligible: false },
  },
  {
    name: "um MySQL explícito é normalizado para true",
    snapshot: { freeShippingRules: '{"minValue":90}', globalFreeShippingEligible: 1 },
    product: { freeShippingRules: "{}", globalFreeShippingEligible: 0 },
    expected: { freeShippingRules: '{"minValue":90}', globalFreeShippingEligible: true },
  },
  {
    name: "zero MySQL em string é normalizado para false, não recebe fallback",
    snapshot: { freeShippingRules: "{}", globalFreeShippingEligible: "0" },
    product: { freeShippingRules: '{"minValue":200}', globalFreeShippingEligible: "1" },
    expected: { freeShippingRules: "{}", globalFreeShippingEligible: false },
  },
  {
    name: "um MySQL em string é normalizado para true",
    snapshot: { freeShippingRules: '{"minValue":90}', globalFreeShippingEligible: "1" },
    product: { freeShippingRules: "{}", globalFreeShippingEligible: "0" },
    expected: { freeShippingRules: '{"minValue":90}', globalFreeShippingEligible: true },
  },
] satisfies Array<{
  name: string;
  snapshot: ShippingSnapshot;
  product: ShippingSnapshot;
  expected: ShippingSnapshot;
}>;

describe.each(owners)("getCartByUser: $name", (owner) => {
  it.each(readCases)("$name", async ({ snapshot, product, expected }) => {
    mocks.execute.mockImplementation(async (statement: SQL) => {
      const query = dialect.sqlToQuery(statement);
      queries.push(query);
      return [[{ id: 7, ...projectShipping(query.sql, snapshot, product) }], []];
    });

    const rows = await getCartByUser(owner.userId, owner.sessionId);

    expect(queries).toHaveLength(1);
    const query = queries[0];
    const sql = normalizedSql(query);
    expect(sql).toContain("COALESCE(ci.freeShippingRules, p.freeShippingRules, '{}') as freeShippingRules");
    expect(sql).toContain("COALESCE(ci.globalFreeShippingEligible, p.globalFreeShippingEligible, true) as globalFreeShippingEligible");
    expect(sql).toContain("FROM cartItems ci JOIN products p ON ci.productId = p.id");
    expect(sql).toContain(`WHERE ci.${owner.column} = ? ORDER BY ci.createdAt ASC, ci.id ASC`);
    expect(query.params).toEqual([owner.value]);
    expect(rows).toEqual([{ id: 7, ...expected }]);
  });

  it.each([
    { value: false, expected: false },
    { value: 0, expected: false },
    { value: "0", expected: false },
    { value: true, expected: true },
    { value: 1, expected: true },
    { value: "1", expected: true },
    { value: null, expected: true },
    { value: undefined, expected: true },
  ])("normaliza retorno SQL bruto $value para $expected sem alterar demais campos", async ({ value, expected }) => {
    const rawRow = {
      id: 7,
      userId: owner.userId,
      sessionId: owner.sessionId,
      quantity: 3,
      priceAtCart: "75.00",
      freeShippingRules: ' { "minValue": 90 } ',
      selectedAttributes: '{"acabamento":"fosco"}',
      customDimensions: '{"width":10,"height":20}',
      variationSnapshot: '[{"id":1,"name":"fosco"}]',
      allowMotoExpress: 0,
      globalFreeShippingEligible: value,
    };
    mocks.execute.mockResolvedValueOnce([[rawRow], []]);

    const rows = await getCartByUser(owner.userId, owner.sessionId);

    expect(mocks.execute).toHaveBeenCalledTimes(1);
    expect(rows).toEqual([{ ...rawRow, globalFreeShippingEligible: expected }]);
    expect(rawRow.globalFreeShippingEligible).toBe(value);
  });
});

const updateCases = [
  { name: "campo omitido", extra: {}, assignsRules: false },
  { name: "undefined explícito", extra: { freeShippingRules: undefined }, assignsRules: false },
  { name: "NULL explícito", extra: { freeShippingRules: null }, assignsRules: true },
  { name: "JSON vazio explícito", extra: { freeShippingRules: "{}" }, assignsRules: true },
  { name: "JSON explícito", extra: { freeShippingRules: '{"minValue":120}' }, assignsRules: true },
];

const otherAssignments = [
  "quantity", "shippingWeight", "selectedAttributes", "customDimensions", "priceAtCart", "pixPriceAtCart",
  "maxInstallments", "cardPriceAtCart", "selectedPaymentMethod", "artFileUrl", "artFileUrls", "notes",
  "variationSnapshot", "prazoName", "prazoHours", "urgencyRate", "urgencyMultiplier", "urgencyUnit",
  "urgencySurcharge", "forecastDate", "forecastLabel", "cepDestino",
].map((field) => `${field} = ?`).join(", ");

const otherParams = [
  3, null, null, null, 75, 75, 12, 75, "pix", null, null, null,
  null, null, 0, null, null, null, null, null, null, null,
];

describe.each([
  ...owners,
  { name: "usuário prioritário sobre sessão", userId: 42, sessionId: "ignored-session", column: "userId", value: 42 },
])("updateCartItemDetails: $name", (owner) => {
  it.each(updateCases)("$name preserva demais campos e ownership", async ({ extra, assignsRules }) => {
    await updateCartItemDetails(7, owner.userId, owner.sessionId, {
      quantity: 3,
      priceAtCart: 75,
      ...extra,
    });

    expect(queries).toHaveLength(1);
    const query = queries[0];
    const rulesAssignment = assignsRules ? ", freeShippingRules = ?" : "";
    expect(normalizedSql(query)).toBe(
      `UPDATE cartItems SET ${otherAssignments}${rulesAssignment}, updatedAt = NOW() WHERE id = ? AND ${owner.column} = ?`,
    );
    expect(query.params).toEqual([
      ...otherParams,
      ...(assignsRules ? [extra.freeShippingRules] : []),
      7,
      owner.value,
    ]);
    // Without an assignment in SET, editing details cannot overwrite the snapshot.
    if (!assignsRules) expect(query.sql).not.toContain("freeShippingRules");
  });
});

describe("ownership do carrinho", () => {
  it("prioriza usuário no SELECT quando também há sessão", async () => {
    await getCartByUser(42, "ignored-session");
    expect(normalizedSql(queries[0])).toContain("WHERE ci.userId = ?");
    expect(queries[0].params).toEqual([42]);
  });

  it("não executa SELECT nem UPDATE sem proprietário", async () => {
    expect(await getCartByUser(null, null)).toEqual([]);
    await updateCartItemDetails(7, null, null, { quantity: 3, priceAtCart: 75, freeShippingRules: null });
    expect(mocks.execute).not.toHaveBeenCalled();
  });
});
