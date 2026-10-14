import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const detail = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");

describe("acabamento visual da área de artes", () => {
  it("neutraliza upload da prévia e Preflight técnico", () => {
    expect(detail).toContain('focus-within:ring-2 focus-within:ring-gray-300');
    expect(detail).toContain('isDragging ? "border-gray-300 bg-gray-100" : "border-gray-100 bg-gray-50"');
    expect(detail).toContain('className="rounded-lg border border-gray-100 bg-gray-50 px-2.5 py-2 text-[10px] text-gray-700"');
    expect(detail).not.toContain('border-pink-400 bg-pink-50');
    expect(detail).not.toContain('border-orange-200 bg-orange-50');
    expect(detail).not.toContain('border-blue-200 bg-blue-50 text-blue-700');
  });
});
