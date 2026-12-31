import { afterEach, describe, expect, test } from "bun:test";
import { fetchDigests } from "../src/lib/dashboard-data.ts";

const STORED = Array.from({ length: 30 }, (_, i) => ({
  week: `2026-W${String(i + 1).padStart(2, "0")}`,
  range_start: new Date(Date.UTC(2026, 0, 5 + i * 7)).toISOString().slice(0, 10),
  revenue_net: 100 * (i + 1),
}));

const realFetch = globalThis.fetch;
const env = { ...process.env };
afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

describe("fetchDigests", () => {
  test("returns the 26 most recent weeks, oldest first", async () => {
    process.env.SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_KEY = "test-key";
    // Mimic PostgREST: apply order, then limit.
    globalThis.fetch = (async (input: string | URL | Request) => {
      const u = new URL(String(input));
      const desc = (u.searchParams.get("order") ?? "").endsWith(".desc");
      const limit = Number(u.searchParams.get("limit"));
      const sorted = desc ? [...STORED].reverse() : [...STORED];
      return new Response(JSON.stringify(sorted.slice(0, limit)), { status: 200 });
    }) as unknown as typeof fetch;

    const rows = await fetchDigests();
    expect(rows).toHaveLength(26);
    expect(rows[0].week).toBe("2026-W05");
    expect(rows[rows.length - 1].week).toBe("2026-W30");
  });

  test("returns [] when Supabase is not configured", async () => {
    delete process.env.SUPABASE_URL;
    expect(await fetchDigests()).toEqual([]);
  });
});
