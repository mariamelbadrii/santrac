// Phone numbers for Egyptian local and international customers, typed with
// either Latin or Arabic-Indic digits. Used by the public quote/contact
// forms and by the admin WhatsApp action, which must never fall back to
// the company's own number when a customer's number is missing/invalid.
const ARABIC_INDIC_DIGITS: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
};

export function normalizePhoneInput(value: string): string {
  return value.replace(/[٠-٩]/g, (digit) => ARABIC_INDIC_DIGITS[digit] ?? digit);
}

// A usable phone/WhatsApp number needs at least 8 actual digits once
// Arabic-Indic digits are normalized and everything else (spaces, +, -,
// parentheses) is stripped — enough to reject stray text without being
// strict about country-specific formats.
export function isValidPhone(value: string | null | undefined): boolean {
  if (!value) return false;
  const digits = normalizePhoneInput(value).replace(/\D/g, "");
  return digits.length >= 8;
}
