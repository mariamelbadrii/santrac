import { describe, it, expect } from "vitest";
import { normalizeExternalUrl } from "@/lib/url";

describe("normalizeExternalUrl", () => {
  it("passes through an already-absolute URL unchanged", () => {
    expect(normalizeExternalUrl("https://facebook.com/santrac")).toBe("https://facebook.com/santrac");
    expect(normalizeExternalUrl("http://facebook.com/santrac")).toBe("http://facebook.com/santrac");
  });

  it("prepends https:// to a bare domain, so it never resolves as an in-app relative path", () => {
    expect(normalizeExternalUrl("facebook.com/santrac")).toBe("https://facebook.com/santrac");
    expect(normalizeExternalUrl("www.facebook.com/santrac")).toBe("https://www.facebook.com/santrac");
  });

  it("returns null for empty/missing input", () => {
    expect(normalizeExternalUrl("")).toBeNull();
    expect(normalizeExternalUrl(null)).toBeNull();
    expect(normalizeExternalUrl(undefined)).toBeNull();
  });
});
