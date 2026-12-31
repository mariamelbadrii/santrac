import type { EquipmentRow } from "@/lib/database.types";
import { hasAmbiguousMeasurementSpec } from "@/lib/equipment-specs";

export type DataQualityReason = "model_review" | "ambiguous_spec" | "missing_photo";

export interface DataQualityFlag {
  equipment: EquipmentRow;
  reasons: DataQualityReason[];
}

// A conservative, explainable *suggestion* only — never auto-applied, never
// written back to the database by this function. Flags a model that looks
// like "<Brand> <short number>" (e.g. "TCM 6", "Toyota 1", "JCB 3") as worth
// checking against the real manufacturer model number, without inferring
// what that number means or touching the stored value. A real model number
// — "535-140", "8FD30" — has more digits, a hyphen, or letters mixed into
// the number, and is left alone.
function looksLikeUnverifiedModel(
  equipment: Pick<EquipmentRow, "brand" | "model" | "model_is_reference">,
): boolean {
  if (equipment.model_is_reference) return false; // already flagged and handled
  const brand = equipment.brand.trim().toLowerCase();
  const model = equipment.model.trim();
  const modelLower = model.toLowerCase();
  const remainder = modelLower.startsWith(brand) ? model.slice(brand.length).trim() : model;
  return /^\d{1,2}$/.test(remainder);
}

// Runs the whole data-quality pass over a batch of equipment rows (e.g. the
// full admin inventory list) and returns only the rows with at least one
// finding, each with the specific reason(s) so an admin can act on exactly
// what's wrong rather than a generic warning.
export function auditEquipment(equipment: EquipmentRow[]): DataQualityFlag[] {
  return equipment
    .map((item): DataQualityFlag => {
      const reasons: DataQualityReason[] = [];
      if (looksLikeUnverifiedModel(item)) reasons.push("model_review");
      if (hasAmbiguousMeasurementSpec(item.specifications)) reasons.push("ambiguous_spec");
      if (!item.main_image) reasons.push("missing_photo");
      return { equipment: item, reasons };
    })
    .filter((flag) => flag.reasons.length > 0);
}
