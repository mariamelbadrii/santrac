import { describe, it, expect, vi, beforeEach } from "vitest";
import { trackEvent, getQueuedEvents } from "@/lib/analytics";

describe("trackEvent deduplication", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("drops an identical event fired immediately after the first (e.g. StrictMode double-invoke)", () => {
    const before = getQueuedEvents().length;
    trackEvent("PageView", { page: "home" });
    trackEvent("PageView", { page: "home" });
    expect(getQueuedEvents().length).toBe(before + 1);
  });

  it("still records the same event type again once enough time has passed", () => {
    const before = getQueuedEvents().length;
    trackEvent("PageView", { page: "equipment-dedupe-test" });
    vi.advanceTimersByTime(1500);
    trackEvent("PageView", { page: "equipment-dedupe-test" });
    expect(getQueuedEvents().length).toBe(before + 2);
  });

  it("does not dedupe two different events fired back to back", () => {
    const before = getQueuedEvents().length;
    trackEvent("ViewContent", { equipment_id: "a" });
    trackEvent("ViewContent", { equipment_id: "b" });
    expect(getQueuedEvents().length).toBe(before + 2);
  });
});
