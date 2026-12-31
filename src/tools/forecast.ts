import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { fetchJson, optionalEnv, requireEnv } from "../lib/http.ts";
import { linearSlope, mean, projectNext } from "../lib/format.ts";

interface HistoryRow {
  week: string;
  range_start: string;
  revenue_net: number;
  bookings_attended: number;
  reach_total: number;
}

export const forecastNext = tool(
  "forecast_next",
  "Linear forecast of revenue, bookings, reach for N future weeks. Compares to quarterly target.",
  {
    weeks: z.number().int().min(1).max(8).describe("How many weeks ahead to forecast"),
  },
  async ({ weeks }) => {
    const supa = requireEnv("SUPABASE_URL");
    const key = requireEnv("SUPABASE_SERVICE_KEY");
    const target = Number(optionalEnv("DIGEST_QUARTERLY_TARGET") ?? "50000");

    // Newest 12 weeks, then back to chronological order for the slope fit.
    const recent = await fetchJson<HistoryRow[]>(
      `${supa}/rest/v1/digests?select=week,range_start,revenue_net,bookings_attended,reach_total&order=range_start.desc&limit=12`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } }
    );
    const rows = [...recent].reverse();

    const revenueSeries = rows.map((r) => Number(r.revenue_net));
    const bookingsSeries = rows.map((r) => Number(r.bookings_attended));
    const reachSeries = rows.map((r) => Number(r.reach_total));

    const revenue4wk = Array.from({ length: weeks }, (_, i) =>
      projectNext(revenueSeries, i + 1)
    );
    const bookings4wk = Array.from({ length: weeks }, (_, i) =>
      projectNext(bookingsSeries, i + 1)
    );
    const reach4wk = Array.from({ length: weeks }, (_, i) =>
      projectNext(reachSeries, i + 1)
    );

    const revenueSlope = linearSlope(revenueSeries);
    const projectedAvgWeekly = revenue4wk.reduce((s, v) => s + Math.max(0, v), 0) / Math.max(weeks, 1);
    const meanWeeklyRevenue = mean(revenueSeries);

    const weeksLeftInQuarter = 13 - rows.length;
    const qtdRevenue = revenueSeries.reduce((s, v) => s + v, 0);
    const projectedRemainder = Math.max(0, projectedAvgWeekly) * Math.max(0, weeksLeftInQuarter);
    const projectedQuarterTotal = qtdRevenue + projectedRemainder;
    const vsTargetPct = (projectedQuarterTotal / target) * 100;

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              horizon_weeks: weeks,
              history_weeks: rows.length,
              revenue_forecast: revenue4wk,
              bookings_forecast: bookings4wk,
              reach_forecast: reach4wk,
              revenue_trend_slope: revenueSlope,
              mean_weekly_revenue: meanWeeklyRevenue,
              quarter_to_date_revenue: qtdRevenue,
              projected_quarter_total: projectedQuarterTotal,
              quarterly_target: target,
              vs_target_pct: vsTargetPct - 100,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);
