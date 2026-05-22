import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { fetchJson, requireEnv } from "../lib/http.ts";
import { mean, stddev, zScore } from "../lib/format.ts";

const METRIC_COLUMNS: Record<string, string> = {
  revenue_net: "revenue_net",
  bookings_attended: "bookings_attended",
  reach_total: "reach_total",
  new_followers: "new_followers",
  profile_views: "profile_views",
  inquiries_count: "inquiries_count",
};

export const anomalyCheck = tool(
  "anomaly_check",
  "Compute z-score for a metric vs rolling 8-week mean and stddev. Excludes the current week.",
  {
    week: z.string().describe("Current week, e.g. '2026-W21' (excluded from the baseline)"),
    metric: z
      .enum([
        "revenue_net",
        "bookings_attended",
        "reach_total",
        "new_followers",
        "profile_views",
        "inquiries_count",
      ])
      .describe("Metric column to score"),
    value: z.number().describe("Current week's value to score against history"),
  },
  async ({ week, metric, value }) => {
    const supa = requireEnv("SUPABASE_URL");
    const key = requireEnv("SUPABASE_SERVICE_KEY");
    const col = METRIC_COLUMNS[metric];
    const rows = await fetchJson<Record<string, number>[]>(
      `${supa}/rest/v1/digests?select=${col}&week=neq.${week}&order=range_start.desc&limit=8`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } }
    );
    const series = rows.map((r) => Number(r[col] ?? 0)).filter((v) => Number.isFinite(v));
    const z = zScore(value, series);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              metric,
              value,
              sample_size: series.length,
              mean: mean(series),
              stddev: stddev(series),
              z_score: z,
              flagged: z !== null && Math.abs(z) > 2,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);
