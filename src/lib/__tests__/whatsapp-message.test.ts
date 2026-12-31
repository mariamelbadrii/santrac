import { describe, it, expect } from "vitest";
import { buildEquipmentWhatsAppMessage, publicEquipmentUrl } from "@/lib/display";

describe("buildEquipmentWhatsAppMessage", () => {
  const verified = {
    brand: "JCB",
    model: "535-140",
    model_is_reference: false,
    year: 2015,
    slug: "jcb-535-140",
  };
  const reference = {
    brand: "TCM",
    model: "TCM 6",
    model_is_reference: true,
    year: 2009,
    slug: "tcm-4-5-ton-forklift-2009",
  };

  it("asks to confirm price/availability and offers an inspection, in English", () => {
    const message = buildEquipmentWhatsAppMessage(verified, "Forklift", "en");
    expect(message).toContain("confirm the price and availability");
    expect(message).toContain("2015 JCB 535-140");
    expect(message).toContain("inspection");
    expect(message).toContain(publicEquipmentUrl("jcb-535-140"));
  });

  it("uses reference framing (not a false model claim) for unverified listings", () => {
    const message = buildEquipmentWhatsAppMessage(reference, "Forklift", "en");
    expect(message).toContain("2009 TCM Forklift");
    expect(message).toContain("reference TCM 6");
  });

  it("includes a verified capacity in the reference-listing draft when available", () => {
    const message = buildEquipmentWhatsAppMessage(reference, "Forklift", "en", "4.5 t");
    expect(message).toContain("2009 TCM 4.5 t Forklift");
  });

  it("produces a natural Arabic draft", () => {
    const message = buildEquipmentWhatsAppMessage(verified, "رافعة شوكية", "ar");
    expect(message).toContain("سانتراك");
    expect(message).toContain("معاينة");
    expect(message).toContain(publicEquipmentUrl("jcb-535-140"));
  });
});
