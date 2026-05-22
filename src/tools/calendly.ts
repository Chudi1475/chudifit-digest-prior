import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { fetchJson, requireEnv } from "../lib/http.ts";

interface CalendlyEvent {
  uri: string;
  status: string;
  start_time: string;
  end_time: string;
  invitees_counter?: { active: number; limit: number; total: number };
  cancellation?: { canceler_type?: string; canceled_by?: string };
}

interface CalendlyPage {
  collection: CalendlyEvent[];
  pagination: { next_page_token?: string | null };
}

export const calendlyBookings = tool(
  "calendly_bookings",
  "Get Calendly booking stats for a date range. Returns scheduled, attended, no-shows, attendance_rate.",
  {
    start: z.string().describe("ISO date YYYY-MM-DD"),
    end: z.string().describe("ISO date YYYY-MM-DD"),
  },
  async ({ start, end }) => {
    const key = requireEnv("CALENDLY_API_TOKEN");
    const user = await fetchJson<{ resource: { uri: string } }>(
      "https://api.calendly.com/users/me",
      { headers: { Authorization: `Bearer ${key}` } }
    );
    const events: CalendlyEvent[] = [];
    let pageToken: string | null = null;
    for (let i = 0; i < 10; i++) {
      const params = new URLSearchParams({
        user: user.resource.uri,
        min_start_time: `${start}T00:00:00Z`,
        max_start_time: `${end}T23:59:59Z`,
        count: "100",
      });
      if (pageToken) params.set("page_token", pageToken);
      const page = await fetchJson<CalendlyPage>(
        `https://api.calendly.com/scheduled_events?${params}`,
        { headers: { Authorization: `Bearer ${key}` } }
      );
      events.push(...page.collection);
      pageToken = page.pagination?.next_page_token ?? null;
      if (!pageToken) break;
    }
    const now = new Date();
    const completed = events.filter(
      (e) => e.status === "active" && new Date(e.end_time) < now
    );
    const canceledByInvitee = events.filter(
      (e) => e.status === "canceled" && e.cancellation?.canceler_type === "invitee"
    );
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              range: { start, end },
              scheduled: events.length,
              attended: completed.length,
              noShows: canceledByInvitee.length,
              attendanceRate:
                events.length > 0 ? completed.length / events.length : 0,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);
