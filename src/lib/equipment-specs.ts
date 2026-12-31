// Recognizes common spec keys (capacity, lift height) across *explicit*
// unit variations (kg/t, mm/m) without altering the raw specifications
// object that's actually displayed — used only to extract comparable
// numbers for filtering and for pulling capacity/lift height out as
// distinct fields. A value with no explicit unit, or an unrecognized unit,
// is treated as ambiguous (unknown) rather than guessed at by magnitude —
// it's still shown (via its raw text) but excluded from numeric filtering,
// and surfaced to admins as needing a unit added (see data-quality.ts).

const CAPACITY_KEY_RE = /capacity/i;
const LIFT_HEIGHT_KEY_RE = /lift.*height|height.*lift|mast.*height|max(imum)?.*height/i;

type SpecRecord = Record<string, string | number | boolean>;

function findSpecEntry(
  specifications: SpecRecord | null | undefined,
  pattern: RegExp,
): { key: string; value: string } | null {
  if (!specifications) return null;
  for (const [key, value] of Object.entries(specifications)) {
    if (pattern.test(key)) return { key, value: String(value) };
  }
  return null;
}

function parseMeasurement(
  raw: string,
  smallUnitWords: string[],
  bigUnitWords: string[],
  factor: number,
): number | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/-?\d+(?:\.\d+)?/);
  if (!match || match.index === undefined) return null;
  const num = parseFloat(match[0]);
  if (!Number.isFinite(num)) return null;

  const unitText = trimmed.slice(match.index + match[0].length).trim().toLowerCase();
  if (bigUnitWords.includes(unitText)) return num;
  if (smallUnitWords.includes(unitText)) return num * factor;
  // No unit, or a unit we don't recognize (e.g. "ft") — ambiguous, not
  // guessed at by magnitude. Never silently assumed to be tonnes/meters.
  return null;
}

export function parseCapacityKg(value: string): number | null {
  return parseMeasurement(value, ["t", "ton", "tons", "tonne", "tonnes"], ["kg", "kgs"], 1000);
}

export function parseLiftHeightMm(value: string): number | null {
  return parseMeasurement(
    value,
    ["m", "meter", "meters", "metre", "metres"],
    ["mm", "millimeter", "millimeters", "millimetre", "millimetres"],
    1000,
  );
}

const POWER_TYPE_KEY_RE = /fuel|power\s*type/i;

export function extractPowerType(specifications: SpecRecord | null | undefined): string | null {
  const found = findSpecEntry(specifications, POWER_TYPE_KEY_RE);
  return found?.value ?? null;
}

export interface ExtractedSpec {
  key: string;
  raw: string;
  valueKg?: number;
  valueMm?: number;
}

export function extractCapacity(specifications: SpecRecord | null | undefined): ExtractedSpec | null {
  const found = findSpecEntry(specifications, CAPACITY_KEY_RE);
  if (!found) return null;
  const valueKg = parseCapacityKg(found.value) ?? undefined;
  return { key: found.key, raw: found.value, valueKg };
}

export function extractLiftHeight(specifications: SpecRecord | null | undefined): ExtractedSpec | null {
  const found = findSpecEntry(specifications, LIFT_HEIGHT_KEY_RE);
  if (!found) return null;
  const valueMm = parseLiftHeightMm(found.value) ?? undefined;
  return { key: found.key, raw: found.value, valueMm };
}

// True when a capacity/lift-height spec exists but couldn't be parsed
// (no explicit, recognized unit) — the kind of record the admin data
// quality report surfaces for manual review, per "flag ambiguous
// specifications for manual review" rather than guessing a unit.
export function hasAmbiguousMeasurementSpec(specifications: SpecRecord | null | undefined): boolean {
  const capacity = extractCapacity(specifications);
  const liftHeight = extractLiftHeight(specifications);
  return (capacity !== null && capacity.valueKg === undefined) || (liftHeight !== null && liftHeight.valueMm === undefined);
}

// Formats an extracted capacity for display, preferring a clean "4.5 t"
// over whatever units the admin happened to type, while falling back to
// the raw text when the value couldn't be parsed (still shown, per "keep
// approximations", never hidden just because it isn't numeric).
export function formatCapacity(spec: ExtractedSpec, locale: "en" | "ar"): string {
  if (spec.valueKg === undefined) return spec.raw;
  const tonnes = spec.valueKg / 1000;
  const amount = new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
    maximumFractionDigits: 2,
  }).format(tonnes);
  return locale === "ar" ? `${amount} طن` : `${amount} t`;
}

export function formatLiftHeight(spec: ExtractedSpec, locale: "en" | "ar"): string {
  if (spec.valueMm === undefined) return spec.raw;
  const meters = spec.valueMm / 1000;
  const amount = new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", {
    maximumFractionDigits: 2,
  }).format(meters);
  return locale === "ar" ? `${amount} م` : `${amount} m`;
}
