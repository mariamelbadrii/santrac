import { describe, it, expect } from "vitest";
import {
  parseCapacityKg,
  parseLiftHeightMm,
  extractCapacity,
  extractLiftHeight,
  extractPowerType,
  formatCapacity,
  formatLiftHeight,
} from "@/lib/equipment-specs";

describe("parseCapacityKg", () => {
  it("parses an explicit tonnes unit", () => {
    expect(parseCapacityKg("4.5 t")).toBe(4500);
    expect(parseCapacityKg("4.5t")).toBe(4500);
    expect(parseCapacityKg("3 tons")).toBe(3000);
  });

  it("parses an explicit kg unit", () => {
    expect(parseCapacityKg("4500 kg")).toBe(4500);
    expect(parseCapacityKg("4500kg")).toBe(4500);
  });

  it("falls back to a magnitude heuristic when no unit is given", () => {
    expect(parseCapacityKg("4.5")).toBe(4500); // small number -> tonnes
    expect(parseCapacityKg("4500")).toBe(4500); // large number -> already kg
  });

  it("returns null (unknown) for an unrecognized unit, never 0", () => {
    expect(parseCapacityKg("4.5 ft")).toBeNull();
    expect(parseCapacityKg("n/a")).toBeNull();
    expect(parseCapacityKg("")).toBeNull();
  });
});

describe("parseLiftHeightMm", () => {
  it("parses meters and millimeters", () => {
    expect(parseLiftHeightMm("13.5 m")).toBe(13500);
    expect(parseLiftHeightMm("13.5m")).toBe(13500);
    expect(parseLiftHeightMm("13500 mm")).toBe(13500);
  });

  it("does not mistake mm for a bare m unit", () => {
    expect(parseLiftHeightMm("13500mm")).toBe(13500);
  });

  it("uses the magnitude heuristic without a unit", () => {
    expect(parseLiftHeightMm("13.5")).toBe(13500);
    expect(parseLiftHeightMm("13500")).toBe(13500);
  });
});

describe("extractCapacity / extractLiftHeight", () => {
  it("finds capacity and lift height across key-name variations", () => {
    const specs = { "Rated Capacity": "4.5 t", "Max Lift Height": "13.5 m", Mast: "3-stage" };
    expect(extractCapacity(specs)).toEqual({ key: "Rated Capacity", raw: "4.5 t", valueKg: 4500 });
    expect(extractLiftHeight(specs)).toEqual({ key: "Max Lift Height", raw: "13.5 m", valueMm: 13500 });
  });

  it("returns null when no matching key exists", () => {
    expect(extractCapacity({ Mast: "3-stage" })).toBeNull();
    expect(extractLiftHeight(null)).toBeNull();
  });

  it("still returns the raw value when the unit can't be parsed", () => {
    const spec = extractCapacity({ Capacity: "heavy duty" });
    expect(spec).toEqual({ key: "Capacity", raw: "heavy duty", valueKg: undefined });
  });
});

describe("extractPowerType", () => {
  it("matches common fuel/power-type keys", () => {
    expect(extractPowerType({ "Fuel Type": "Diesel" })).toBe("Diesel");
    expect(extractPowerType({ "Power Type": "Electric" })).toBe("Electric");
    expect(extractPowerType({ Mast: "3-stage" })).toBeNull();
  });
});

describe("formatCapacity / formatLiftHeight", () => {
  it("formats a parsed value cleanly in both locales", () => {
    const spec = extractCapacity({ Capacity: "4.5 t" })!;
    expect(formatCapacity(spec, "en")).toBe("4.5 t");
    expect(formatCapacity(spec, "ar")).toBe("4.5 طن");
  });

  it("falls back to the raw text when unparseable", () => {
    const spec = extractCapacity({ Capacity: "heavy duty" })!;
    expect(formatCapacity(spec, "en")).toBe("heavy duty");
  });

  it("formats lift height in meters", () => {
    const spec = extractLiftHeight({ "Lift Height": "13500 mm" })!;
    expect(formatLiftHeight(spec, "en")).toBe("13.5 m");
  });
});
