import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { fetchJson, optionalEnv } from "../lib/http.ts";

interface GmailListResponse {
  messages?: { id: string; threadId: string }[];
  nextPageToken?: string;
}

interface GmailMessage {
  id: string;
  threadId: string;
  snippet: string;
  payload: {
    headers: { name: string; value: string }[];
  };
  internalDate: string;
}

const COACHING_KEYWORDS = [
  "coaching",
  "program",
  "training",
  "tall",
  "interested",
  "sign up",
  "join",
  "rates",
  "pricing",
  "consult",
  "1-on-1",
  "1on1",
];

const JUNK_KEYWORDS = [
  "unsubscribe",
  "affiliate",
  "recruiter",
  "your application",
  "promotion",
  "newsletter",
  "noreply",
];

const PARTNER_DOMAINS = ["prozis.com", "dfyne.com", "aybl.com"];

function categorize(headers: { name: string; value: string }[], snippet: string): string {
  const from = (headers.find((h) => h.name.toLowerCase() === "from")?.value || "").toLowerCase();
  const subject = (headers.find((h) => h.name.toLowerCase() === "subject")?.value || "").toLowerCase();
  const text = `${subject} ${snippet}`.toLowerCase();

  if (JUNK_KEYWORDS.some((k) => text.includes(k))) return "junk";
  if (PARTNER_DOMAINS.some((d) => from.includes(d))) return "brand_partner";
  if (/referred|sent me|recommended|friend/.test(text)) return "warm_referral";
  if (COACHING_KEYWORDS.some((k) => text.includes(k))) return "cold_inbound";
  return "junk";
}

// Gmail's before: is exclusive and date-only values use Pacific time. Epoch
// seconds give exact UTC bounds covering start..end inclusive.
export function gmailDateRange(start: string, end: string): string {
  const after = Math.floor(Date.parse(`${start}T00:00:00Z`) / 1000);
  const before = Math.floor(Date.parse(`${end}T00:00:00Z`) / 1000) + 86400;
  return `after:${after} before:${before}`;
}

export const gmailInquiries = tool(
  "gmail_inquiries",
  "Search Gmail for new client inquiries in a date range. Categorizes by cold/warm/partner/junk.",
  {
    start: z.string().describe("ISO date YYYY-MM-DD"),
    end: z.string().describe("ISO date YYYY-MM-DD"),
  },
  async ({ start, end }) => {
    const token = optionalEnv("GMAIL_ACCESS_TOKEN");
    if (!token) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              configured: false,
              note: "GMAIL_ACCESS_TOKEN not set; skipping inquiry analysis",
            }),
          },
        ],
      };
    }
    const query = `is:unread ${gmailDateRange(start, end)} -in:sent -in:chats`;
    const list = await fetchJson<GmailListResponse>(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(query)}&maxResults=100`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const messages = list.messages || [];
    const detailed: { from: string; subject: string; snippet: string; category: string }[] = [];
    for (const m of messages.slice(0, 50)) {
      try {
        const msg = await fetchJson<GmailMessage>(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const headers = msg.payload.headers;
        const from = headers.find((h) => h.name === "From")?.value || "";
        const subject = headers.find((h) => h.name === "Subject")?.value || "";
        const category = categorize(headers, msg.snippet);
        detailed.push({ from, subject, snippet: msg.snippet.slice(0, 120), category });
      } catch {
        // skip individual fetch errors
      }
    }
    const breakdown = {
      cold_inbound: detailed.filter((d) => d.category === "cold_inbound").length,
      warm_referral: detailed.filter((d) => d.category === "warm_referral").length,
      brand_partner: detailed.filter((d) => d.category === "brand_partner").length,
    };
    const junk_count = detailed.filter((d) => d.category === "junk").length;
    const top_senders = detailed
      .filter((d) => d.category !== "junk")
      .slice(0, 5)
      .map((d) => ({ from: d.from, subject_preview: d.subject.slice(0, 80) }));
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              configured: true,
              range: { start, end },
              total_count:
                breakdown.cold_inbound + breakdown.warm_referral + breakdown.brand_partner,
              breakdown,
              junk_count,
              top_senders,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);
