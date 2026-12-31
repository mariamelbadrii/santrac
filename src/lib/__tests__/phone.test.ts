import { describe, it, expect } from "vitest";
import { isValidPhone, normalizePhoneInput } from "@/lib/phone";

describe("normalizePhoneInput", () => {
  it("converts Arabic-Indic digits to Latin digits", () => {
    expect(normalizePhoneInput("٠١٠١٢٣٤٥٦٧٨")).toBe("01012345678");
  });

  it("leaves Latin digits and punctuation untouched", () => {
    expect(normalizePhoneInput("+20 10 1234 5678")).toBe("+20 10 1234 5678");
  });
});

describe("isValidPhone", () => {
  it("accepts a real-looking Egyptian or international number", () => {
    expect(isValidPhone("01012345678")).toBe(true);
    expect(isValidPhone("+20 10 1234 5678")).toBe(true);
    expect(isValidPhone("٠١٠١٢٣٤٥٦٧٨")).toBe(true);
  });

  it("rejects missing or too-short input, never silently accepting stray text", () => {
    expect(isValidPhone(null)).toBe(false);
    expect(isValidPhone(undefined)).toBe(false);
    expect(isValidPhone("")).toBe(false);
    expect(isValidPhone("abc")).toBe(false);
    expect(isValidPhone("12345")).toBe(false);
  });
});
