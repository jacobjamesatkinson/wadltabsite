import { describe, expect, it } from "vitest";
import { formatLocalDate, parseLocalDate, venueDebateDate } from "./dates";

describe("venueDebateDate", () => {
  const monday = parseLocalDate("2026-10-19");
  const on = (rosterDay: string | null) =>
    formatLocalDate(venueDebateDate(monday, rosterDay)!);

  it("offsets from the round's Monday across both roster weeks", () => {
    expect(on("Wednesday A")).toBe("2026-10-21");
    expect(on("Friday B")).toBe("2026-10-30");
  });

  it("falls back to the Monday without a known roster day", () => {
    expect(on(null)).toBe("2026-10-19");
    expect(on("Someday")).toBe("2026-10-19");
  });

  it("returns null when the round has no date", () => {
    expect(venueDebateDate(null, "Monday A")).toBeNull();
  });
});
