import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEFAULT_LOCAL_MOTO_LIMITS, getLocalDeliveryEligibility, getLocalMotoItemLimits, getLocalMotoRestrictionReason, mergeLocalMotoLimits } from "../client/src/lib/local-delivery-eligibility";

// Renderiza o JSX real do aviso, isolado dos efeitos de cotação e navegação.
const source = readFileSync(new URL("../client/src/pages/ecommerce/ProductDetail.tsx", import.meta.url), "utf8");
const start = source.indexOf("{(motoDimensionGuidance.hasLimits ||");
const end = source.indexOf("{measuresCountdown > 0 && (", start);
if (start < 0 || end < 0) throw new Error("Quadro de limites não encontrado");
const jsx = source.slice(start, end);
const code = transformSync(`function Guidance(props: any) {
  const { localDeliveryEligibility, motoDimensionGuidance, product, motoLimits } = props;
  return (<>${jsx}</>);
}`, { loader: "tsx", jsx: "transform", target: "es2022" }).code;
const Guidance = new Function("React", "AlertTriangle", "Bike", "mergeLocalMotoLimits", "getLocalMotoItemLimits", `${code}; return Guidance;`)(React, () => null, () => null, mergeLocalMotoLimits, getLocalMotoItemLimits);
const motoLimits = { ...DEFAULT_LOCAL_MOTO_LIMITS, maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 1000, maxCartItems: 5 };
const product = { motoMaxWidthM: 1.5, motoMaxHeightM: 10, motoMaxWeightKg: 5, carMaxWeightKg: 20 };

function renderGuidance(width: number, height: number, quantity = 1, carMaxWeightKg = 20) {
  const input = {
    totalWeightKg: width * height * 0.5 * quantity,
    carMaxWeightKg,
    dimensionsCm: [width * 100, height * 100, 0],
    dimensionsM: [width, height, 0],
    dimensionMode: "width-height" as const,
    limits: motoLimits,
  };
  const eligibility = getLocalDeliveryEligibility(input);
  const localDeliveryEligibility = { ...eligibility, motoEligible: !getLocalMotoRestrictionReason(input) };
  return renderToStaticMarkup(React.createElement(Guidance, {
    localDeliveryEligibility, motoLimits, product: { ...product, carMaxWeightKg },
    motoDimensionGuidance: { hasLimits: true, maxWidthM: 1.5, maxHeightM: 10 },
  }));
}

describe("quadro informativo dinâmico de Medidas", () => {
  it("1 × 5 m / 2,5 kg: mostra largura e peso da MOTO", () => {
    const html = renderGuidance(1, 5);
    expect(html).toContain("Limites para entrega por MOTO");
    expect(html).toContain("Largura máxima: 1,50 m · Peso máximo: 5,00 kg");
    expect(html).not.toContain("excedidos");
    expect(html).toContain("bg-pink-50/60");
  });
  it("2 × 5 m / 5 kg: largura excedida mostra os limites do CARRO", () => {
    const html = renderGuidance(2, 5);
    expect(html).toContain("Estas medidas/peso excedem o limite da MOTO.");
    expect(html).toContain("Limites para entrega por CARRO: Peso máximo 20,00 kg");
    expect(html).toContain("este pedido seguirá por CARRO ou Transportadora.");
    expect(html).toContain("bg-amber-50");
  });
  it("peso excedido com largura válida também muda para CARRO", () => {
    expect(renderGuidance(1, 5, 3)).toContain("Limites para entrega por CARRO:");
  });
  it("10 × 5 m / 25 kg: informa que MOTO e CARRO não podem entregar", () => {
    const html = renderGuidance(10, 5);
    expect(html).toContain("Limites para entrega por CARRO excedidos (Peso máximo: 20,00 kg).");
    expect(html).toContain("Este produto não poderá ser entregue por MOTO nem CARRO; escolha uma Transportadora disponível.");
    expect(html).not.toContain("este pedido seguirá por CARRO");
  });
  it("respeita o limite exato do CARRO e o retorno à MOTO", () => {
    expect(renderGuidance(8, 5)).toContain("este pedido seguirá por CARRO");
    expect(renderGuidance(1, 5)).toContain("Limites para entrega por MOTO");
  });
  it("CARRO sem limite configurado não inventa restrição de 0 kg", () => {
    const html = renderGuidance(10, 5, 1, 0);
    expect(html).toContain("sem limite de peso configurado");
    expect(html).not.toContain("excedidos");
  });
});
