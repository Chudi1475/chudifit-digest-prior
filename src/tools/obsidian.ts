import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { optionalEnv } from "../lib/http.ts";
import { ROSTER, BRAND_PARTNERS } from "../lib/thresholds.ts";

async function vaultRoot(): Promise<string | null> {
  const v = optionalEnv("OBSIDIAN_VAULT_PATH");
  if (!v) return null;
  try {
    await stat(v);
    return v;
  } catch {
    return null;
  }
}

function parseFrontmatter(md: string): Record<string, string> {
  const match = md.match(/^---\n([\s\S]+?)\n---/);
  if (!match) return {};
  const out: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const m = line.match(/^([\w-]+):\s*(.*)$/);
    if (m) out[m[1].toLowerCase()] = m[2].trim();
  }
  return out;
}

function num(s: string | undefined): number | null {
  if (!s) return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

export const obsidianClients = tool(
  "obsidian_clients",
  "Read client adherence and progress data from the Obsidian CRM vault for the current week.",
  { week: z.string() },
  async ({ week }) => {
    const root = await vaultRoot();
    if (!root) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ configured: false, note: "OBSIDIAN_VAULT_PATH not set" }),
          },
        ],
      };
    }
    const clientsDir = join(root, "Clients");
    const clients: any[] = [];
    let files: string[] = [];
    try {
      files = await readdir(clientsDir);
    } catch {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              configured: true,
              note: `No Clients/ directory found at ${clientsDir}`,
              clients: [],
            }),
          },
        ],
      };
    }
    for (const name of ROSTER) {
      const matchFile = files.find((f) =>
        f.toLowerCase().startsWith(name.toLowerCase()) && f.endsWith(".md")
      );
      if (!matchFile) continue;
      const path = join(clientsDir, matchFile);
      const content = await readFile(path, "utf-8");
      const fm = parseFrontmatter(content);
      const sessions = (content.match(/^- \[x\] /gm) || []).length;
      const target = num(fm.weekly_sessions_target) ?? 4;
      const messages = (content.match(new RegExp(`^${week} message`, "gm")) || []).length;
      const lastContact = num(fm.days_since_contact) ?? 0;
      clients.push({
        name,
        adherence_pct: target > 0 ? Math.min(1, sessions / target) : 0,
        weight_lb: num(fm.weight_lb),
        body_fat_pct: num(fm.body_fat_pct),
        message_count: messages,
        days_since_contact: lastContact,
        sessions_logged: sessions,
        target_sessions: target,
      });
    }
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ configured: true, week, clients }, null, 2),
        },
      ],
    };
  }
);

export const obsidianPartners = tool(
  "obsidian_partners",
  "Read brand-partner activity (Prozis, DFYNE, AYBL) for the current week.",
  { week: z.string() },
  async ({ week }) => {
    const root = await vaultRoot();
    if (!root) {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ configured: false, note: "OBSIDIAN_VAULT_PATH not set" }),
          },
        ],
      };
    }
    const partnersDir = join(root, "Partners");
    const partners: any[] = [];
    let files: string[] = [];
    try {
      files = await readdir(partnersDir);
    } catch {
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({
              configured: true,
              note: `No Partners/ directory at ${partnersDir}`,
              partners: [],
            }),
          },
        ],
      };
    }
    for (const partner of BRAND_PARTNERS) {
      const matchFile = files.find((f) =>
        f.toLowerCase().startsWith(partner.toLowerCase()) && f.endsWith(".md")
      );
      if (!matchFile) {
        partners.push({
          name: partner,
          posts_count: 0,
          reach: 0,
          bookings: 0,
          revenue: 0,
          conv_rate: 0,
        });
        continue;
      }
      const content = await readFile(join(partnersDir, matchFile), "utf-8");
      const weekLines = content
        .split("\n")
        .filter((l) => l.includes(week) || l.includes(week.replace("-W", " week ")));
      const posts = weekLines.filter((l) => /posted|reel|story|carousel/i.test(l)).length;
      const reachM = content.match(new RegExp(`${week}.*reach[: ]+([\\d,]+)`, "i"));
      const reach = reachM ? parseInt(reachM[1].replace(/,/g, ""), 10) : 0;
      const bookingsM = content.match(new RegExp(`${week}.*bookings[: ]+(\\d+)`, "i"));
      const bookings = bookingsM ? parseInt(bookingsM[1], 10) : 0;
      const revenueM = content.match(new RegExp(`${week}.*revenue[: ]+\\$?([\\d,.]+)`, "i"));
      const revenue = revenueM ? parseFloat(revenueM[1].replace(/,/g, "")) : 0;
      partners.push({
        name: partner,
        posts_count: posts,
        reach,
        bookings,
        revenue,
        conv_rate: reach > 0 ? bookings / reach : 0,
      });
    }
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({ configured: true, week, partners }, null, 2),
        },
      ],
    };
  }
);
