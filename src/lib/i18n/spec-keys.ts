// equipment.specifications is a single flexible JSONB object shared across
// locales (no specifications_ar column), so admin-entered keys/values show
// in whichever language the admin typed them. This translates the common,
// recurring technical keys and value tokens seen across equipment types,
// with a conservative exact-match fallback to the raw text for anything
// not recognized — never a machine translation of free-form admin prose.

const SPEC_KEY_AR: Record<string, string> = {
  capacity: "الحمولة",
  "rated capacity": "الحمولة المقررة",
  "lifting capacity": "حمولة الرفع",
  "load capacity": "حمولة الرفع",
  "lift height": "ارتفاع الرفع",
  "max lift height": "أقصى ارتفاع رفع",
  "maximum lift height": "أقصى ارتفاع رفع",
  mast: "الصاري",
  "mast type": "نوع الصاري",
  "fuel type": "نوع الوقود",
  fuel: "الوقود",
  "power type": "نوع الطاقة",
  hours: "ساعات التشغيل",
  "operating hours": "ساعات التشغيل",
  attachments: "الملحقات",
  tires: "الإطارات",
  tyres: "الإطارات",
  "tire type": "نوع الإطارات",
  "tyre type": "نوع الإطارات",
  engine: "المحرك",
  transmission: "ناقل الحركة",
  weight: "الوزن",
  "operating weight": "وزن التشغيل",
  "bucket capacity": "سعة الجرافة",
  "year of manufacture": "سنة الصنع",
  "serial number": "الرقم التسلسلي",
  "stock reference": "الرقم المرجعي",
};

export function localizeSpecKey(key: string, locale: "en" | "ar"): string {
  if (locale !== "ar") return key;
  return SPEC_KEY_AR[key.trim().toLowerCase()] ?? key;
}

// Only exact, whole-value matches are translated — a value embedded in a
// longer free-text sentence is left as-is rather than guessed at.
const SPEC_VALUE_AR: Record<string, string> = {
  "3-stage": "3 مراحل",
  "3 stage": "3 مراحل",
  "two-stage": "مرحلتان",
  "2-stage": "مرحلتان",
  "2 stage": "مرحلتان",
  "single stage": "مرحلة واحدة",
  diesel: "ديزل",
  petrol: "بنزين",
  gasoline: "بنزين",
  electric: "كهربائي",
  lpg: "غاز",
  "lp gas": "غاز",
  dual: "مزدوج",
  manual: "يدوي",
  automatic: "أوتوماتيك",
  "solid tires": "إطارات صلبة",
  "solid tyres": "إطارات صلبة",
  "pneumatic tires": "إطارات هوائية",
  "pneumatic tyres": "إطارات هوائية",
  yes: "نعم",
  no: "لا",
};

export function localizeSpecValue(value: string, locale: "en" | "ar"): string {
  if (locale !== "ar") return value;
  return SPEC_VALUE_AR[value.trim().toLowerCase()] ?? value;
}
