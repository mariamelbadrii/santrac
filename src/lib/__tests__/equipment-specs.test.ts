import { describe, it, expect } from "vitest";
import {
  parseCapacityKg,
  parseLiftHeightMm,
  extractCapacity,
  extractLiftHeight,
  extractPowerType,
  hasAmbiguousMeasurementSpec,
  findRelatedEquipment,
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

  it("never infers a unit from magnitude — a bare number is ambiguous, not guessed", () => {
    expect(parseCapacityKg("4.5")).toBeNull();
    expect(parseCapacityKg("4500")).toBeNull();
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

  it("never infers a unit from magnitude without one given", () => {
    expect(parseLiftHeightMm("13.5")).toBeNull();
    expect(parseLiftHeightMm("13500")).toBeNull();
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

  it("still returns the raw value when the unit can't be parsed (unitless or unrecognized)", () => {
    expect(extractCapacity({ Capacity: "heavy duty" })).toEqual({
      key: "Capacity",
      raw: "heavy duty",
      valueKg: undefined,
    });
    expect(extractCapacity({ Capacity: "4.5" })).toEqual({ key: "Capacity", raw: "4.5", valueKg: undefined });
  });
});

describe("extractPowerType", () => {
  it("matches common fuel/power-type keys", () => {
    expect(extractPowerType({ "Fuel Type": "Diesel" })).toBe("Diesel");
    expect(extractPowerType({ "Power Type": "Electric" })).toBe("Electric");
    expect(extractPowerType({ Mast: "3-stage" })).toBeNull();
  });
});

describe("hasAmbiguousMeasurementSpec", () => {
  it("flags a capacity/lift-height value with no explicit unit", () => {
    expect(hasAmbiguousMeasurementSpec({ Capacity: "4.5" })).toBe(true);
    expect(hasAmbiguousMeasurementSpec({ "Lift Height": "13.5" })).toBe(true);
  });

  it("does not flag a properly unitized value", () => {
    expect(hasAmbiguousMeasurementSpec({ Capacity: "4.5 t" })).toBe(false);
  });

  it("does not flag equipment with no capacity/lift-height spec at all", () => {
    expect(hasAmbiguousMeasurementSpec({ Mast: "3-stage" })).toBe(false);
    expect(hasAmbiguousMeasurementSpec(null)).toBe(false);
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

describe("findRelatedEquipment", () => {
  const current = {
    id: "current",
    category: "Forklift",
    status: "published",
    published: true,
    availability: "in_stock",
    specifications: { Capacity: "4 t" },
  };

  function item(overrides: Record<string, unknown>) {
    return {
      id: "x",
      category: "Forklift",
      status: "published",
      published: true,
      availability: "in_stock",
      specifications: {},
      ...overrides,
    };
  }

  it("excludes sold, archived, and unpublished listings", () => {
    const candidates = [
      item({ id: "sold-status", status: "sold" }),
      item({ id: "sold-availability", availability: "sold" }),
      item({ id: "archived", status: "archived" }),
      item({ id: "unpublished", published: false }),
      item({ id: "ok" }),
    ];
    const related = findRelatedEquipment(current, candidates);
    expect(related.map((r) => r.id)).toEqual(["ok"]);
  });

  it("excludes a different category and the current listing itself", () => {
    const candidates = [item({ id: "current" }), item({ id: "other-category", category: "Crane" })];
    const related = findRelatedEquipment(current, candidates);
    expect(related).toEqual([]);
  });

  it("prioritizes in-stock over incoming", () => {
    const candidates = [
      item({ id: "incoming", availability: "incoming" }),
      item({ id: "in-stock", availability: "in_stock" }),
    ];
    const related = findRelatedEquipment(current, candidates);
    expect(related.map((r) => r.id)).toEqual(["in-stock", "incoming"]);
  });

  it("ranks closer capacity first within the same availability tier", () => {
    const candidates = [
      item({ id: "far", specifications: { Capacity: "10 t" } }),
      item({ id: "close", specifications: { Capacity: "4.5 t" } }),
      item({ id: "unknown-capacity", specifications: {} }),
    ];
    const related = findRelatedEquipment(current, candidates);
    expect(related.map((r) => r.id)).toEqual(["close", "far", "unknown-capacity"]);
  });

  it("caps results at the given limit", () => {
    const candidates = Array.from({ length: 5 }, (_, i) => item({ id: `item-${i}` }));
    expect(findRelatedEquipment(current, candidates, 3)).toHaveLength(3);
  });
});
