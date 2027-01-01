import type { EquipmentRow, EquipmentTypeRow } from "@/lib/database.types";

const EMPTY = "—";

export function displayOrDash(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return EMPTY;
  return String(value);
}

export function formatPrice(
  equipment: Pick<EquipmentRow, "price_mode" | "price">,
  locale: "en" | "ar",
): string {
  if (equipment.price_mode === "on_request" || equipment.price === null) {
    return locale === "ar" ? "السعر عند الطلب" : "Price on request";
  }
  // SANTRAC prices in Egyptian Pounds — force Latin digits even in the
  // Arabic locale (natural Arabic business usage: "700,000 ج.م.", not
  // Eastern Arabic-Indic numerals).
  const amount = new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
    maximumFractionDigits: 0,
  }).format(equipment.price);
  return locale === "ar" ? `${amount} ج.م.` : `${amount} EGP`;
}

// `localizedCategory` is only used as a fallback title when the model is
// flagged as an unverified reference label (model_is_reference) — pass the
// already-localized category name where you have one (see localizeCategory
// below); omitting it just keeps showing brand + model as before.
// `capacityLabel` (e.g. "4.5 t", from formatCapacity — only ever a value
// parsed from an *explicit* unit, never guessed) is woven into that
// fallback title too, e.g. "TCM 4.5 t Forklift", since a verified capacity
// is useful customer-facing information even when the model number isn't.
export function equipmentTitle(
  equipment: Pick<EquipmentRow, "brand" | "model" | "model_is_reference">,
  localizedCategory?: string,
  capacityLabel?: string,
): string {
  if (equipment.model_is_reference && localizedCategory) {
    return [equipment.brand, capacityLabel, localizedCategory].filter(Boolean).join(" ");
  }
  return `${equipment.brand} ${equipment.model}`.trim();
}

// A visible "Reference: TCM 6" line for listings whose model is an
// internal stock label rather than a verified manufacturer model number.
// Returns null for ordinary (verified) listings.
export function equipmentReferenceLabel(
  equipment: Pick<EquipmentRow, "model" | "model_is_reference">,
  locale: "en" | "ar",
): string | null {
  if (!equipment.model_is_reference) return null;
  return locale === "ar" ? `مرجع: ${equipment.model}` : `Reference: ${equipment.model}`;
}

// equipment.category is stored as free text matching an equipment_types
// row's name_en (see EquipmentForm's category <Select>). In Arabic, show
// that type's admin-configured name_ar instead of leaking the English
// category text — falling back to the raw value if no match is configured.
export function localizeCategory(
  category: string,
  types: Pick<EquipmentTypeRow, "name_en" | "name_ar">[],
  locale: "en" | "ar",
): string {
  if (locale !== "ar") return category;
  const match = types.find((type) => type.name_en === category);
  return match?.name_ar || category;
}

// `location` is free text (no location_ar column), so only well-known
// Egyptian locations can be translated; anything else is shown as-is.
const KNOWN_LOCATIONS_AR: Record<string, string> = {
  "10th of ramadan": "العاشر من رمضان",
  "10th of ramadan city": "مدينة العاشر من رمضان",
  "6th of october": "السادس من أكتوبر",
  "6th of october city": "مدينة السادس من أكتوبر",
  cairo: "القاهرة",
  giza: "الجيزة",
  alexandria: "الإسكندرية",
  "new cairo": "القاهرة الجديدة",
  "nasr city": "مدينة نصر",
  "obour city": "مدينة العبور",
  "sadat city": "مدينة السادات",
  ismailia: "الإسماعيلية",
  suez: "السويس",
  "port said": "بورسعيد",
  mansoura: "المنصورة",
  tanta: "طنطا",
};

export function localizeLocation(
  location: string | null | undefined,
  locale: "en" | "ar",
): string | null | undefined {
  if (locale !== "ar" || !location) return location;
  return KNOWN_LOCATIONS_AR[location.trim().toLowerCase()] ?? location;
}

// A stable, shareable public URL for a listing — used for the WhatsApp
// draft below and for the quote page's shareable link.
export function publicEquipmentUrl(slug: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/equipment/${slug}`;
}

// Natural-language WhatsApp draft in the current locale, asking the team to
// confirm price/availability and offering an inspection, with the public
// listing link appended. Opening this draft is not a submitted lead — it's
// just a prefilled message the customer still has to send.
export function buildEquipmentWhatsAppMessage(
  equipment: Pick<EquipmentRow, "brand" | "model" | "model_is_reference" | "year" | "slug">,
  localizedCategory: string,
  locale: "en" | "ar",
  capacityLabel?: string,
): string {
  const title = equipmentTitle(equipment, localizedCategory, capacityLabel);
  const withYear = equipment.year ? `${equipment.year} ${title}` : title;
  const url = publicEquipmentUrl(equipment.slug);

  if (locale === "ar") {
    const reference = equipment.model_is_reference ? `، مرجع ${equipment.model}` : "";
    return `مرحبًا صانتراك، هل يمكنكم تأكيد السعر والتوفر لـ ${withYear}${reference}؟ أرغب أيضًا في ترتيب معاينة.\n${url}`;
  }
  const reference = equipment.model_is_reference ? `, reference ${equipment.model}` : "";
  return `Hello SANTRAC, could you confirm the price and availability of the ${withYear}${reference}? I would also like to arrange an inspection.\n${url}`;
}
