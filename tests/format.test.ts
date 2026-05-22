import { describe, expect, test } from "bun:test";
import {
  pctDelta,
  formatPct,
  formatUsd,
  compact,
  mean,
  stddev,
  zScore,
  linearSlope,
  projectNext,
} from "../src/lib/format.ts";

describe("pctDelta", () => {
  test("basic delta", () => {
    expect(pctDelta(110, 100)).toBe(10);
  });
  test("negative delta", () => {
    expect(pctDelta(80, 100)).toBe(-20);
  });
  test("zero prior", () => {
    expect(pctDelta(50, 0)).toBe(100);
    expect(pctDelta(0, 0)).toBe(0);
  });
});

describe("formatPct", () => {
  test("positive prefix", () => {
    expect(formatPct(10.5)).toBe("+10.5");
  });
  test("negative", () => {
    expect(formatPct(-3.2)).toBe("-3.2");
  });
});

describe("formatUsd", () => {
  test("no decimals by default", () => {
    expect(formatUsd(1234.5)).toBe("$1,235");
  });
});

describe("compact", () => {
  test("K suffix", () => {
    expect(compact(14200)).toBe("14.2K");
  });
  test("M suffix", () => {
    expect(compact(1500000)).toBe("1.5M");
  });
  test("small numbers unchanged", () => {
    expect(compact(42)).toBe("42");
  });
});

describe("mean / stddev / zScore", () => {
  test("mean", () => {
    expect(mean([1, 2, 3, 4, 5])).toBe(3);
  });
  test("stddev", () => {
    const sd = stddev([2, 4, 4, 4, 5, 5, 7, 9]);
    expect(sd).toBeCloseTo(2.138, 2);
  });
  test("zScore null on too-small sample", () => {
    expect(zScore(5, [1, 2])).toBeNull();
  });
  test("zScore null on zero variance", () => {
    expect(zScore(5, [3, 3, 3, 3, 3])).toBeNull();
  });
  test("zScore basic", () => {
    const z = zScore(10, [1, 2, 3, 4, 5, 6, 7, 8]);
    expect(z).not.toBeNull();
    expect(z!).toBeGreaterThan(1.5);
  });
});

describe("linearSlope / projectNext", () => {
  test("flat series slope 0", () => {
    expect(linearSlope([5, 5, 5, 5])).toBe(0);
  });
  test("increasing slope positive", () => {
    expect(linearSlope([1, 2, 3, 4, 5])).toBe(1);
  });
  test("project one step ahead", () => {
    const next = projectNext([1, 2, 3, 4, 5], 1);
    expect(next).toBeCloseTo(6, 1);
  });
});
