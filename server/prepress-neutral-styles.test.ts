import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const detail = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");

describe("acabamento visual neutro da Pré-Impressão", () => {
  it("usa fundo e bordas neutras nos três blocos principais", () => {
    expect(detail).toContain('order-2 rounded-lg border border-gray-100 bg-gray-50');
    expect(detail).toContain('border border-gray-100 bg-gray-50 p-2 text-xs');
    expect(detail).toContain('space-y-1.5 rounded border border-gray-100 bg-gray-50');
    expect(detail).not.toContain('order-2 bg-blue-50 rounded-lg border border-blue-200');
    expect(detail).not.toContain('border border-green-200 bg-green-50/40');
  });

  it("desloca levemente o checkbox para alinhar com a lixeira", () => {
    expect(detail).toContain('className="ml-1 flex min-w-0 items-center gap-2 cursor-pointer select-none"');
  });
});
