import { afterEach, describe, expect, test } from "bun:test";
import { gmailInquiries } from "../src/tools/gmail.ts";

const realFetch = globalThis.fetch;
const env = { ...process.env };
afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

async function searchQuery(start: string, end: string): Promise<string> {
  process.env.GMAIL_ACCESS_TOKEN = "test-token";
  let q = "";
  globalThis.fetch = (async (input: string | URL | Request) => {
    q = new URL(String(input)).searchParams.get("q") ?? "";
    return new Response(JSON.stringify({ messages: [] }), { status: 200 });
  }) as unknown as typeof fetch;
  await gmailInquiries.handler({ start, end }, {});
  return q;
}

function bound(q: string, op: "after" | "before"): number {
  const m = q.match(new RegExp(`${op}:(\\S+)`));
  return Number(m?.[1]);
}

describe("gmail_inquiries search range", () => {
  test("covers every day from start through end in UTC", async () => {
    const q = await searchQuery("2026-05-11", "2026-05-17");
    expect(bound(q, "after")).toBe(Date.parse("2026-05-11T00:00:00Z") / 1000);
    // before: is exclusive, so it must be the start of the day after `end`.
    expect(bound(q, "before")).toBe(Date.parse("2026-05-18T00:00:00Z") / 1000);
    // A message late on the Sunday is inside the window.
    const lateSunday = Date.parse("2026-05-17T23:30:00Z") / 1000;
    expect(lateSunday).toBeGreaterThan(bound(q, "after"));
    expect(lateSunday).toBeLessThan(bound(q, "before"));
  });

  test("keeps the other filters", async () => {
    const q = await searchQuery("2026-05-11", "2026-05-17");
    expect(q.startsWith("is:unread ")).toBe(true);
    expect(q.endsWith(" -in:sent -in:chats")).toBe(true);
  });
});
