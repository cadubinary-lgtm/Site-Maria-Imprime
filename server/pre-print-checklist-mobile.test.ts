import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const source = readFileSync("client/src/components/home/PrePrintChecklist.tsx", "utf8");

describe("checklist Antes de imprimir no mobile", () => {
  it("mantém o mascote desktop loiro com lupa na mesma composição", () => {
    expect(source).toContain('const MASCOTE = "/manus-storage/mascote-loira-lupa_c11b5ab3.png";');
  });

  it("usa o mascote enviado somente na composição mobile", () => {
    expect(source).toContain('const MOBILE_MASCOTE = "/manus-storage/mascote-loira-mobile_07e9366c.png";');
    expect(source).toContain("src={MOBILE_MASCOTE}");
    expect(source).toContain('className="md:hidden px-4 pt-5 pb-5"');
    expect(source).toContain('style={{ width: "46%" }}');
    expect(source).toContain("src={MASCOTE}");
  });

  it("mantém o desktop separado e preserva o link de normas", () => {
    expect(source).toContain('className="hidden md:flex flex-row items-stretch"');
    expect(source).toContain('className="hidden md:block absolute object-contain');
    expect(source).toContain('href="/documentos/normas-envio-arte"');
    expect(source).toContain("Ver normas");
    expect(source).toContain('className={`${HOME_PRIMARY_ACTION_CLASS} mt-5 w-36 self-center`}');
    expect(source).toContain("max-md:hidden");
    expect(source.match(/>\s*Ver normas\s*</g)?.length).toBe(2);
    expect(source).not.toContain('className={`${HOME_PRIMARY_ACTION_CLASS} h-11 w-44 !px-0 text-base`}');
  });
});
