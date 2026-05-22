import { describe, expect, test } from "bun:test";
import {
  isoWeekOf,
  priorIsoWeek,
  rangeForLastCompleteWeek,
  rangeForWeek,
  toIsoDate,
  digestFilenameForWeek,
} from "../src/lib/dates.ts";

describe("isoWeekOf", () => {
  test("returns YYYY-Www format", () => {
    const w = isoWeekOf(new Date("2026-05-21"));
    expect(w).toMatch(/^\d{4}-W\d{2}$/);
  });

  test("week 1 of 2026 is the week of Jan 1", () => {
    const w = isoWeekOf(new Date("2026-01-02"));
    expect(w).toBe("2026-W01");
  });
});

describe("priorIsoWeek", () => {
  test("decrements within year", () => {
    expect(priorIsoWeek("2026-W21")).toBe("2026-W20");
  });

  test("crosses year boundary", () => {
    expect(priorIsoWeek("2026-W01")).toMatch(/^2025-W5[2-3]$/);
  });

  test("pads zero", () => {
    expect(priorIsoWeek("2026-W10")).toBe("2026-W09");
  });
});

describe("rangeForLastCompleteWeek", () => {
  test("returns Mon-Sun range", () => {
    const r = rangeForLastCompleteWeek(new Date("2026-05-21T12:00:00Z"));
    expect(r.start).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(r.end).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(r.end).getUTCDay()).toBe(0);
    expect(new Date(r.start).getUTCDay()).toBe(1);
  });
});

describe("rangeForWeek", () => {
  test("round-trips through isoWeekOf", () => {
    const r = rangeForWeek("2026-W21");
    const startBack = isoWeekOf(new Date(`${r.start}T12:00:00Z`));
    expect(startBack).toBe("2026-W21");
  });
});

describe("toIsoDate", () => {
  test("returns YYYY-MM-DD", () => {
    expect(toIsoDate(new Date("2026-05-21T12:34:56Z"))).toBe("2026-05-21");
  });
});

describe("digestFilenameForWeek", () => {
  test("replaces -W with -", () => {
    expect(digestFilenameForWeek("2026-W21")).toBe("digest-2026-21.md");
  });
});
