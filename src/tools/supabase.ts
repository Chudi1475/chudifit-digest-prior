import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { fetchJson, requireEnv } from "../lib/http.ts";
import { priorIsoWeek } from "../lib/dates.ts";

function supabaseHeaders() {
  const key = requireEnv("SUPABASE_SERVICE_KEY");
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

function supabaseUrl(): string {
  return requireEnv("SUPABASE_URL");
}

export const saveDigest = tool(
  "save_digest",
  "Save a week's digest numbers to Supabase. week is ISO week string like '2026-W21'.",
  {
    week: z.string(),
    range_start: z.string(),
    range_end: z.string(),
    revenue_net: z.number(),
    revenue_gross: z.number().optional(),
    refunds: z.number().optional(),
    transaction_count: z.number().optional(),
    bookings_scheduled: z.number().optional(),
    bookings_attended: z.number(),
    bookings_no_shows: z.number().optional(),
    reach_total: z.number(),
    impressions_total: z.number().optional(),
    profile_views: z.number().optional(),
    new_followers: z.number().optional(),
    inquiries_count: z.number().optional(),
    digest_path: z.string(),
    flags: z.array(z.string()).optional(),
    raw: z.any().optional(),
  },
  async (args) => {
    const url = `${supabaseUrl()}/rest/v1/digests?on_conflict=week`;
    await fetchJson(url, {
      method: "POST",
      headers: {
        ...supabaseHeaders(),
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(args),
    });
    return {
      content: [{ type: "text" as const, text: `Saved digest for ${args.week}` }],
    };
  }
);

export const loadPriorDigest = tool(
  "load_prior_digest",
  "Load last week's digest for week-over-week comparison.",
  { week: z.string().describe("Current week, e.g. '2026-W21'. Returns prior week.") },
  async ({ week }) => {
    const priorWeek = priorIsoWeek(week);
    const data = await fetchJson<any[]>(
      `${supabaseUrl()}/rest/v1/digests?week=eq.${priorWeek}&select=*`,
      { headers: supabaseHeaders() }
    );
    return {
      content: [
        {
          type: "text" as const,
          text:
            data.length > 0
              ? JSON.stringify(data[0], null, 2)
              : `No prior digest found for ${priorWeek}`,
        },
      ],
    };
  }
);

export const loadHistory = tool(
  "load_history",
  "Load the most recent N digests for trend analysis.",
  { weeks: z.number().int().min(1).max(52).describe("How many recent weeks to load") },
  async ({ weeks }) => {
    const data = await fetchJson<any[]>(
      `${supabaseUrl()}/rest/v1/digests?select=*&order=range_start.desc&limit=${weeks}`,
      { headers: supabaseHeaders() }
    );
    return {
      content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
    };
  }
);
