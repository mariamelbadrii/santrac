import { describe, it, expect } from "vitest";
import { auditEquipment } from "@/lib/data-quality";
import type { EquipmentRow } from "@/lib/database.types";

function makeEquipment(overrides: Partial<EquipmentRow>): EquipmentRow {
  return {
    id: "id",
    slug: "slug",
    category: "Forklift",
    brand: "Brand",
    model: "Model",
    model_is_reference: false,
    year: 2020,
    condition: "used",
    location: null,
    availability: "in_stock",
    price_mode: "on_request",
    price: null,
    main_image: "https://example.com/photo.jpg",
    additional_images: [],
    description_en: null,
    description_ar: null,
    best_suited_for_en: null,
    best_suited_for_ar: null,
    specifications: {},
    featured: false,
    published: true,
    status: "published",
    approval_status: "approved",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("auditEquipment", () => {
  it("flags a brand-name-plus-short-number model for review (TCM 6, Toyota 1, JCB 3)", () => {
    const flags = auditEquipment([
      makeEquipment({ id: "1", brand: "TCM", model: "TCM 6" }),
      makeEquipment({ id: "2", brand: "Toyota", model: "Toyota 1" }),
      makeEquipment({ id: "3", brand: "JCB", model: "JCB 3" }),
    ]);
    expect(flags.map((f) => f.equipment.id)).toEqual(["1", "2", "3"]);
    expect(flags[0].reasons).toContain("model_review");
  });

  it("does not flag a real manufacturer model number", () => {
    const flags = auditEquipment([
      makeEquipment({ id: "4", brand: "JCB", model: "535-140" }),
      makeEquipment({ id: "5", brand: "Toyota", model: "8FD30" }),
    ]);
    expect(flags).toEqual([]);
  });

  it("does not re-flag a model already marked as a reference label", () => {
    const flags = auditEquipment([
      makeEquipment({ id: "6", brand: "TCM", model: "TCM 6", model_is_reference: true }),
    ]);
    expect(flags).toEqual([]);
  });

  it("flags an ambiguous (unitless) capacity/lift-height spec", () => {
    const flags = auditEquipment([makeEquipment({ id: "7", specifications: { Capacity: "4.5" } })]);
    expect(flags[0].reasons).toContain("ambiguous_spec");
  });

  it("flags a missing main photo", () => {
    const flags = auditEquipment([makeEquipment({ id: "8", main_image: null })]);
    expect(flags[0].reasons).toContain("missing_photo");
  });

  it("returns nothing for a clean listing", () => {
    expect(auditEquipment([makeEquipment({ id: "9" })])).toEqual([]);
  });
});
