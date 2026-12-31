import { afterEach, describe, expect, test } from "bun:test";
import { fetchJson } from "../src/lib/http.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function stubFetch(statuses: number[]): { calls: () => number } {
  let n = 0;
  globalThis.fetch = (async () => {
    const status = statuses[Math.min(n, statuses.length - 1)];
    n++;
    return new Response(status === 200 ? JSON.stringify({ ok: true }) : "err", { status });
  }) as unknown as typeof fetch;
  return { calls: () => n };
}

const fast = { retries: 3, backoffMs: 1 };

describe("fetchJson", () => {
  test("does not retry a 4xx response", async () => {
    const s = stubFetch([401]);
    await expect(fetchJson("https://api.example.test/x", {}, fast)).rejects.toThrow("HTTP 401");
    expect(s.calls()).toBe(1);
  });

  test("retries 5xx then succeeds", async () => {
    const s = stubFetch([503, 502, 200]);
    await expect(fetchJson("https://api.example.test/x", {}, fast)).resolves.toEqual({ ok: true });
    expect(s.calls()).toBe(3);
  });

  test("retries 429 until retries are used up", async () => {
    const s = stubFetch([429]);
    await expect(fetchJson("https://api.example.test/x", {}, fast)).rejects.toThrow("HTTP 429");
    expect(s.calls()).toBe(4);
  });

  test("retries network errors", async () => {
    let n = 0;
    globalThis.fetch = (async () => {
      n++;
      if (n === 1) throw new TypeError("fetch failed");
      return new Response("[]", { status: 200 });
    }) as unknown as typeof fetch;
    await expect(fetchJson("https://api.example.test/x", {}, fast)).resolves.toEqual([]);
    expect(n).toBe(2);
  });
});
