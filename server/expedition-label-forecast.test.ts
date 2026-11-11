import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("etiqueta de expedição — previsão", () => {
  const source = readFileSync(resolve(process.cwd(), "client/src/lib/expeditionLabel.ts"), "utf8");

  it("exibe Previsão com o helper pós-compra e não retorna o rótulo antigo", () => {
    expect(source).toContain("Previsão:");
    expect(source).toContain("formatProductionForecast(item.prazoName, item.prazoHours, item.purchaseDate)");
    expect(source).not.toContain("Prazo de produção: Não informado");
  });

  it("mantém espaçamento vertical ampliado entre as informações", () => {
    expect(source).toContain("informationLineHeight = 3.6");
    expect(source).toContain("index * informationLineHeight");
  });
});
