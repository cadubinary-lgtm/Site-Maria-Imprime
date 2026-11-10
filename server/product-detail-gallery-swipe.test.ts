import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("product detail mobile gallery swipe", () => {
  const source = readFileSync(resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");

  it("supports horizontal touch navigation while preserving vertical page scrolling", () => {
    expect(source).toContain("handleGalleryTouchStart");
    expect(source).toContain("handleGalleryTouchEnd");
    expect(source).toContain("touch-pan-y");
    expect(source).toContain("minimumSwipeDistance = 40");
    expect(source).toContain("Math.abs(deltaX) <= Math.abs(deltaY)");
    expect(source).toContain("onTouchCancel");
  });

  it("keeps the existing arrow and thumbnail controls", () => {
    expect(source).toContain("ChevronLeft");
    expect(source).toContain("ChevronRight");
    expect(source).toContain("onClick={() => setCurrentImageIndex(idx)}");
  });
});
