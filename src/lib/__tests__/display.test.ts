import { describe, it, expect } from "vitest";
import { equipmentTitle, equipmentReferenceLabel, localizeCategory, localizeLocation } from "@/lib/display";

describe("equipmentTitle", () => {
  it("shows brand + verified model by default", () => {
    expect(equipmentTitle({ brand: "JCB", model: "535-140", model_is_reference: false })).toBe(
      "JCB 535-140",
    );
  });

  it("never shows an unverified reference label as a real model, when a category is available", () => {
    expect(
      equipmentTitle({ brand: "TCM", model: "TCM 6", model_is_reference: true }, "Forklift"),
    ).toBe("TCM Forklift");
  });

  it("falls back to brand + model if flagged but no category was passed", () => {
    expect(equipmentTitle({ brand: "TCM", model: "TCM 6", model_is_reference: true })).toBe(
      "TCM TCM 6",
    );
  });

  it("weaves a verified capacity label into the reference-listing title", () => {
    expect(
      equipmentTitle({ brand: "TCM", model: "TCM 6", model_is_reference: true }, "Forklift", "4.5 t"),
    ).toBe("TCM 4.5 t Forklift");
  });

  it("ignores a capacity label for verified listings (never changes a real model title)", () => {
    expect(
      equipmentTitle({ brand: "JCB", model: "535-140", model_is_reference: false }, "Telehandler", "4 t"),
    ).toBe("JCB 535-140");
  });
});

describe("equipmentReferenceLabel", () => {
  it("returns null for verified listings", () => {
    expect(equipmentReferenceLabel({ model: "535-140", model_is_reference: false }, "en")).toBeNull();
  });

  it("returns a visible reference line for flagged listings", () => {
    expect(equipmentReferenceLabel({ model: "TCM 6", model_is_reference: true }, "en" as const)).toBe(
      "Reference: TCM 6",
    );
    expect(equipmentReferenceLabel({ model: "TCM 6", model_is_reference: true }, "ar" as const)).toBe(
      "مرجع: TCM 6",
    );
  });
});

describe("localizeCategory", () => {
  const types = [{ name_en: "Telehandler", name_ar: "تلي هاندلر" }];

  it("passes through English untouched", () => {
    expect(localizeCategory("Telehandler", types, "en")).toBe("Telehandler");
  });

  it("shows the configured Arabic name for a matching type", () => {
    expect(localizeCategory("Telehandler", types, "ar")).toBe("تلي هاندلر");
  });

  it("falls back to the raw value when no equipment_types row matches", () => {
    expect(localizeCategory("Unlisted Category", types, "ar")).toBe("Unlisted Category");
  });
});

describe("localizeLocation", () => {
  it("translates a well-known Egyptian location in Arabic", () => {
    expect(localizeLocation("10th of Ramadan", "ar")).toBe("العاشر من رمضان");
  });

  it("leaves English untouched and unknown locations untranslated", () => {
    expect(localizeLocation("10th of Ramadan", "en")).toBe("10th of Ramadan");
    expect(localizeLocation("Some Unmapped Place", "ar")).toBe("Some Unmapped Place");
  });
});
