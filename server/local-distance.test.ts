import { describe, expect, it } from "vitest";
import { DEFAULT_LOCAL_DISTANCE_BANDS, parseLocalDistanceBands, normalizeCoordinates } from "../server/local-distance";

describe("local delivery distance configuration", () => {
  it("uses editable bands and orders them by minimum distance", () => {
    const bands = parseLocalDistanceBands(JSON.stringify([
      { minKm: 10, maxKm: 20, motoPrice: 30, carPrice: 50, deliveryDays: 2 },
      { minKm: 0, maxKm: 10, motoPrice: 15, carPrice: 35, deliveryDays: 1 },
    ]));
    expect(bands).toEqual([
      { minKm: 0, maxKm: 10, motoPrice: 15, carPrice: 35, deliveryDays: 1 },
      { minKm: 10, maxKm: 20, motoPrice: 30, carPrice: 50, deliveryDays: 2 },
    ]);
  });

  it("falls back to safe commercial bands when saved JSON is invalid", () => {
    expect(parseLocalDistanceBands("not-json")).toEqual(DEFAULT_LOCAL_DISTANCE_BANDS);
    expect(parseLocalDistanceBands([])).toEqual(DEFAULT_LOCAL_DISTANCE_BANDS);
  });

  it("accepts valid coordinates and rejects invalid map values", () => {
    expect(normalizeCoordinates("-22.89", "-42.02")).toEqual({ latitude: -22.89, longitude: -42.02 });
    expect(normalizeCoordinates(91, 0)).toBeNull();
    expect(normalizeCoordinates(0, "abc")).toBeNull();
  });
});
