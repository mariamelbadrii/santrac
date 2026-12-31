import { describe, it, expect } from "vitest";
import { leadSchema, equipmentSchema } from "@/lib/catalog-schemas";

describe("leadSchema phone handling", () => {
  const base = {
    full_name: "Ahmed Test",
    phone: "",
    equipment_need: "A forklift",
    location: "Cairo",
  };

  it("accepts and normalizes Arabic-Indic digits", () => {
    const result = leadSchema.safeParse({ ...base, phone: "٠١٠١٢٣٤٥٦٧٨" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.phone).toBe("01012345678");
  });

  it("rejects stray text that isn't a real phone number", () => {
    const result = leadSchema.safeParse({ ...base, phone: "abcdef" });
    expect(result.success).toBe(false);
  });
});

describe("leadSchema preferred_visit_date", () => {
  const base = {
    full_name: "Ahmed Test",
    phone: "201012345678",
    equipment_need: "A forklift",
    location: "Cairo",
  };

  it("accepts an empty/omitted date", () => {
    expect(leadSchema.safeParse(base).success).toBe(true);
    expect(leadSchema.safeParse({ ...base, preferred_visit_date: "" }).success).toBe(true);
  });

  it("accepts today or a future date", () => {
    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    expect(leadSchema.safeParse({ ...base, preferred_visit_date: future }).success).toBe(true);
  });

  it("rejects a date in the past", () => {
    const past = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    expect(leadSchema.safeParse({ ...base, preferred_visit_date: past }).success).toBe(false);
  });
});

describe("equipmentSchema model_is_reference", () => {
  it("defaults to false when omitted", () => {
    const result = equipmentSchema.safeParse({
      slug: "jcb-535-140",
      category: "Telehandler",
      brand: "JCB",
      model: "535-140",
      condition: "used",
      availability: "in_stock",
      price_mode: "on_request",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.model_is_reference).toBe(false);
  });
});
