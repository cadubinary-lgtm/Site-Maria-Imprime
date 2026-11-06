import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

describe("seletor de entrega do checkout", () => {
  it("padroniza opções e ações na identidade rosa", () => {
    const source = readFileSync(resolve(root, "client/src/components/checkout/ShippingMethodSelector.tsx"), "utf8");

    expect(source).toContain("HOME_PRIMARY_ACTION_CLASS");
    expect(source).toContain("border-pink-600 bg-pink-50");
    expect(source).toContain("hover:border-pink-300");
    expect(source).toContain("Confirmar Entrega");
  });

  it("mantém retirada e opções calculadas acessíveis", () => {
    const source = readFileSync(resolve(root, "client/src/components/checkout/ShippingMethodSelector.tsx"), "utf8");

    expect(source).toContain('aria-label="Retirar o pedido na loja, grátis"');
    expect(source).toContain('aria-label="Opções de entrega calculadas"');
    expect(source).toContain('aria-pressed={selectedMethod === "retirada"}');
  });

  it("separa nome, prazo e valor para evitar sobreposição em telas estreitas", () => {
    const source = readFileSync(resolve(root, "client/src/components/checkout/ShippingMethodSelector.tsx"), "utf8");

    expect(source).toContain("block min-w-0 flex-1 cursor-pointer");
    expect(source).toContain("items-start justify-between gap-3");
    expect(source).toContain("shrink-0 text-right text-sm font-bold");
    expect(source).toContain("mt-1 text-sm leading-5 text-gray-500");
  });
});
