import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const source = readFileSync("client/src/pages/ecommerce/ProductDetail.tsx", "utf8");

describe("ProductDetail — estados iniciais das sanfonas", () => {
  it("mantém especificações técnicas abertas e resumo do pedido fechado por padrão", () => {
    expect(source).toContain('<details open className="group">');
    expect(source).toContain("const [isOrderSummaryOpen, setIsOrderSummaryOpen] = useState(false);");
    expect(source).toContain("{isOrderSummaryOpen && <div id=\"product-order-summary-content\">");
    expect(source).toContain("setIsOrderSummaryOpen((current) => !current)");
  });

  it("preserva o controle independente da descrição mobile", () => {
    expect(source).toContain("const [isMobileProductInfoOpen, setIsMobileProductInfoOpen] = useState(false);");
    expect(source).toContain("onClick={() => setIsMobileProductInfoOpen((open) => !open)}");
    expect(source).toContain("{isMobileProductInfoOpen ? <ChevronUp");
  });
});
