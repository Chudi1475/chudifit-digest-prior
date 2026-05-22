import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { fetchJson, requireEnv } from "../lib/http.ts";

interface WindsorRow {
  date?: string;
  reach?: number;
  impressions?: number;
  profile_views?: number;
  follows?: number;
}

interface WindsorResponse {
  data?: WindsorRow[];
}

export const instagramReach = tool(
  "instagram_reach",
  "Get Instagram reach and engagement metrics for a date range via Windsor.ai.",
  {
    start: z.string().describe("ISO date YYYY-MM-DD"),
    end: z.string().describe("ISO date YYYY-MM-DD"),
  },
  async ({ start, end }) => {
    const key = requireEnv("WINDSOR_AI_KEY");
    const params = new URLSearchParams({
      api_key: key,
      date_from: start,
      date_to: end,
      fields: "date,reach,impressions,profile_views,follows",
    });
    const data = await fetchJson<WindsorResponse>(
      `https://api.windsor.ai/instagram_insights?${params}`
    );
    const rows = data.data || [];
    const totalReach = rows.reduce((s, r) => s + (r.reach || 0), 0);
    const totalImpressions = rows.reduce((s, r) => s + (r.impressions || 0), 0);
    const profileViews = rows.reduce((s, r) => s + (r.profile_views || 0), 0);
    const newFollowers = rows.reduce((s, r) => s + (r.follows || 0), 0);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              range: { start, end },
              totalReach,
              totalImpressions,
              profileViews,
              newFollowers,
              days_seen: rows.length,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);
