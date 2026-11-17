import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const modalSource = readFileSync(resolve(projectRoot, "client/src/components/checkout/DeliveryLocationModal.tsx"), "utf8");
const mapSource = readFileSync(resolve(projectRoot, "client/src/components/checkout/DeliveryLocationMap.tsx"), "utf8");

function readSource(relativePath: string) {
  return readFileSync(resolve(projectRoot, relativePath), "utf8");
}

describe("janela modal do mapa de entrega", () => {
  it("usa uma janela ampla, responsiva e com área de mapa flexível", () => {
    expect(modalSource).toContain('h-[90vh] w-[95vw] max-w-[95vw]');
    expect(modalSource).toContain('sm:h-[680px] sm:w-[90vw] sm:max-w-3xl');
    expect(modalSource).toContain('lg:h-[700px] lg:max-w-4xl');
    expect(modalSource).toContain('sm:h-[420px] lg:h-[460px]');
    expect(modalSource).toContain('Confirmar localização');
    expect(modalSource).toContain('Digite sua rua, bairro ou ponto de referência');
    expect(modalSource).toContain('distanceKm');
  });

  it("preserva o mapa Leaflet grande e a invalidação de tamanho ao abrir", () => {
    expect(modalSource).toContain('className="h-full min-h-[280px] w-full"');
    expect(mapSource).toContain('map.invalidateSize()');
  });

  it("é usado no configurador, no carrinho principal, no painel lateral e no checkout", () => {
    for (const relativePath of [
      "client/src/pages/ecommerce/ProductDetail.tsx",
      "client/src/pages/ecommerce/CartPage.tsx",
      "client/src/components/CartSidePanel.tsx",
      "client/src/components/checkout/ShippingMethodSelector.tsx",
    ]) {
      expect(readSource(relativePath), relativePath).toContain("DeliveryLocationModal");
    }
  });
});
