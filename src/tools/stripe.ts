import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { fetchJson, requireEnv } from "../lib/http.ts";

interface StripeCharge {
  status: string;
  amount: number;
  amount_refunded?: number;
  created: number;
}

interface StripeList {
  data: StripeCharge[];
  has_more: boolean;
}

async function fetchAllCharges(startTs: number, endTs: number): Promise<StripeCharge[]> {
  const key = requireEnv("STRIPE_SECRET_KEY");
  const charges: StripeCharge[] = [];
  let startingAfter: string | null = null;
  for (let page = 0; page < 20; page++) {
    const params = new URLSearchParams({
      "created[gte]": String(startTs),
      "created[lte]": String(endTs),
      limit: "100",
    });
    if (startingAfter) params.set("starting_after", startingAfter);
    const data = await fetchJson<StripeList & { data: (StripeCharge & { id: string })[] }>(
      `https://api.stripe.com/v1/charges?${params}`,
      { headers: { Authorization: `Bearer ${key}` } }
    );
    charges.push(...data.data);
    if (!data.has_more || data.data.length === 0) break;
    startingAfter = data.data[data.data.length - 1].id;
  }
  return charges;
}

export const stripeRevenue = tool(
  "stripe_revenue",
  "Get Stripe revenue stats for a date range (UTC). Returns gross, net, refunds, transaction count.",
  {
    start: z.string().describe("ISO date YYYY-MM-DD inclusive"),
    end: z.string().describe("ISO date YYYY-MM-DD inclusive"),
  },
  async ({ start, end }) => {
    const startTs = Math.floor(new Date(`${start}T00:00:00Z`).getTime() / 1000);
    const endTs = Math.floor(new Date(`${end}T23:59:59Z`).getTime() / 1000);
    const charges = await fetchAllCharges(startTs, endTs);
    const succeeded = charges.filter((c) => c.status === "succeeded");
    const gross = succeeded.reduce((s, c) => s + c.amount, 0) / 100;
    const refunded = charges.reduce((s, c) => s + (c.amount_refunded || 0), 0) / 100;
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              range: { start, end },
              gross,
              refunded,
              net: gross - refunded,
              transactionCount: succeeded.length,
              charges_seen: charges.length,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);
