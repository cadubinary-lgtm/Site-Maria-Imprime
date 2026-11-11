import { describe, expect, it } from "vitest";
import { formatProductionDeadlineDisplay, formatProductionForecast } from "../client/src/lib/productionDeadlineDisplay";

describe("apresentação visual do prazo de produção", () => {
  it("converte horas exatas em dias úteis sem alterar o valor técnico", () => {
    expect(formatProductionDeadlineDisplay("Prazo Normal", 120)).toBe("5 dias úteis");
    expect(formatProductionDeadlineDisplay("Prazo Normal", 24)).toBe("24 horas");
    expect(formatProductionDeadlineDisplay("Mesmo Dia", 8)).toBe("Mesmo dia");
  });

  it("mantém nomes específicos quando não há horas persistidas", () => {
    expect(formatProductionDeadlineDisplay("48 horas", null)).toBe("48 horas");
    expect(formatProductionDeadlineDisplay("Prazo Express", null)).toBe("Prazo Express");
  });

  it("calcula previsão pós-compra sem contar fins de semana", () => {
    expect(formatProductionForecast("Mesmo Dia", 8, "2026-11-10T12:00:00.000Z")).toBe("Para hoje");
    expect(formatProductionForecast("24 horas", 24, "2026-11-10T12:00:00.000Z")).toContain("Amanhã");
    expect(formatProductionForecast("Prazo Normal", 120, "2026-11-06T12:00:00.000Z")).toBe("13/11/26");
  });
});
