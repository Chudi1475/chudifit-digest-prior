import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { forecastNext } from "../src/tools/forecast.ts";

// 20 stored weeks; revenue climbs 1000/week from 1000 to 20000.
const HISTORY = Array.from({ length: 20 }, (_, i) => ({
  week: `2026-W${String(i + 1).padStart(2, "0")}`,
  range_start: `2026-01-${String(i + 1).padStart(2, "0")}`,
  revenue_net: 1000 * (i + 1),
  bookings_attended: 10 + i,
  reach_total: 5000,
}));

const realFetch = globalThis.fetch;
const env = { ...process.env };

beforeEach(() => {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_KEY = "test-key";
  // Mimic PostgREST: apply order, then limit.
  globalThis.fetch = (async (input: string | URL | Request) => {
    const u = new URL(String(input));
    const [, dir] = (u.searchParams.get("order") ?? "range_start.asc").split(".");
    const limit = Number(u.searchParams.get("limit") ?? HISTORY.length);
    const sorted = dir === "desc" ? [...HISTORY].reverse() : [...HISTORY];
    return new Response(JSON.stringify(sorted.slice(0, limit)), { status: 200 });
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

describe("forecast_next", () => {
  test("projects from the most recent weeks", async () => {
    const res = await forecastNext.handler({ weeks: 1 }, {});
    const out = JSON.parse((res.content[0] as { text: string }).text);
    expect(out.history_weeks).toBe(12);
    expect(out.revenue_forecast[0]).toBeCloseTo(21000, 6);
    expect(out.bookings_forecast[0]).toBeCloseTo(30, 6);
    expect(out.revenue_trend_slope).toBeCloseTo(1000, 6);
    // weeks 9..20 average 14500
    expect(out.mean_weekly_revenue).toBeCloseTo(14500, 6);
  });
});
