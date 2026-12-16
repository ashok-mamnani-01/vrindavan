import { describe, expect, it } from "vitest";
import {
  addDaysLocal,
  countNights,
  formatIsoLocal,
  hasBlockedNightInRange,
  parseIsoLocal,
  validateClientRange,
} from "./dates";

describe("local ISO date helpers & booking rules", () => {
  it("formats and parses local dates without UTC timezone drift", () => {
    const d = new Date(2026, 11, 15); // Dec 15 2026
    expect(formatIsoLocal(d)).toBe("2026-12-15");
    const parsed = parseIsoLocal("2026-12-15");
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(11);
    expect(parsed.getDate()).toBe(15);
  });

  it("enforces max 2 nights and 90-day advance window", () => {
    const today = new Date(2026, 11, 15);
    expect(countNights(today, addDaysLocal(today, 2))).toBe(2);
    expect(validateClientRange(today, addDaysLocal(today, 2), today, 2, 90)).toBeNull();
    expect(validateClientRange(today, addDaysLocal(today, 3), today, 2, 90)).toMatch(/2 nights/i);
    expect(validateClientRange(addDaysLocal(today, 91), addDaysLocal(today, 92), today, 2, 90)).toMatch(/90 days/i);
  });

  it("allows same-day turnover while blocking overlapping occupied nights", () => {
    const occupied = new Set(["2026-12-20", "2026-12-21"]);
    // Check-in on Dec 22 (the checkout day of the Dec 20-22 stay) is allowed!
    expect(hasBlockedNightInRange(parseIsoLocal("2026-12-22"), parseIsoLocal("2026-12-24"), occupied)).toBe(false);
    // Range crossing Dec 21 is blocked!
    expect(hasBlockedNightInRange(parseIsoLocal("2026-12-21"), parseIsoLocal("2026-12-23"), occupied)).toBe(true);
  });
});
