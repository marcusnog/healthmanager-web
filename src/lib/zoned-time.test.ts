import { describe, expect, it } from "vitest";
import { addDays, formatDateBr, todayInZone, weekBounds, zonedToUtc } from "./zoned-time";

describe("zoned-time", () => {
  it("converts a São Paulo wall clock time to UTC", () => {
    expect(zonedToUtc("2026-12-10", "10:00", "America/Sao_Paulo").toISOString()).toBe("2026-12-10T13:00:00.000Z");
    expect(zonedToUtc("2026-12-10", "00:00", "America/Sao_Paulo").toISOString()).toBe("2026-12-10T03:00:00.000Z");
  });

  it("handles zones with positive offsets and a DST shift", () => {
    expect(zonedToUtc("2026-07-01", "09:00", "Europe/Lisbon").toISOString()).toBe("2026-07-01T08:00:00.000Z");
    expect(zonedToUtc("2026-01-15", "09:00", "Europe/Lisbon").toISOString()).toBe("2026-01-15T09:00:00.000Z");
  });

  it("returns today's date on the clinic wall clock", () => {
    const lateUtc = new Date("2026-12-10T01:30:00Z"); // still Dec 9 in São Paulo
    expect(todayInZone("America/Sao_Paulo", lateUtc)).toBe("2026-12-09");
    expect(todayInZone("UTC", lateUtc)).toBe("2026-12-10");
  });

  it("adds days across month boundaries", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("finds Monday-Sunday bounds", () => {
    expect(weekBounds("2026-12-09")).toEqual({ first: "2026-12-07", last: "2026-12-13" }); // Wednesday
    expect(weekBounds("2026-12-13")).toEqual({ first: "2026-12-07", last: "2026-12-13" }); // Sunday
    expect(weekBounds("2026-12-07")).toEqual({ first: "2026-12-07", last: "2026-12-13" }); // Monday
  });

  it("formats yyyy-mm-dd as dd/mm/yyyy", () => {
    expect(formatDateBr("2026-12-09")).toBe("09/12/2026");
  });
});
