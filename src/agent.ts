import { query, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import {
  stripeRevenue,
  calendlyBookings,
  instagramReach,
  saveDigest,
  loadPriorDigest,
  loadHistory,
  gmailInquiries,
  anomalyCheck,
  forecastNext,
  notifySlack,
  obsidianClients,
  obsidianPartners,
} from "./tools/index.ts";
import { brandRulesHook } from "./hooks/brand-rules.ts";
import { log } from "./lib/logger.ts";
import {
  isoWeekOf,
  rangeForLastCompleteWeek,
  rangeForCurrentWeek,
  rangeForWeek,
  digestFilenameForWeek,
} from "./lib/dates.ts";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { CliOptions } from "./types.ts";

const chudifitServer = createSdkMcpServer({
  name: "chudifit",
  version: "1.0.0",
  tools: [
    stripeRevenue,
    calendlyBookings,
    instagramReach,
    saveDigest,
    loadPriorDigest,
    loadHistory,
    gmailInquiries,
    anomalyCheck,
    forecastNext,
    notifySlack,
    obsidianClients,
    obsidianPartners,
  ],
});

// The SDK expects every hook event to map to an array of matchers.
export const DIGEST_HOOKS: Options["hooks"] = {
  PostToolUse: [{ matcher: "Write|Edit", hooks: [brandRulesHook] }],
};

const ALL_TOOLS = [
  "mcp__chudifit__stripe_revenue",
  "mcp__chudifit__calendly_bookings",
  "mcp__chudifit__instagram_reach",
  "mcp__chudifit__save_digest",
  "mcp__chudifit__load_prior_digest",
  "mcp__chudifit__load_history",
  "mcp__chudifit__gmail_inquiries",
  "mcp__chudifit__anomaly_check",
  "mcp__chudifit__forecast_next",
  "mcp__chudifit__notify_slack",
  "mcp__chudifit__obsidian_clients",
  "mcp__chudifit__obsidian_partners",
  "Read",
  "Write",
  "Edit",
  "Glob",
  "Grep",
  "Bash",
  "Task",
];

function buildPrompt(week: string, start: string, end: string, opts: CliOptions, digestPath: string): string {
  const optional: string[] = [];
  if (opts.critique) optional.push("Then spawn the `critic` sub-agent to review the draft. If verdict is 'revise', edit the digest to address the priority_fix.");
  if (opts.content) optional.push("Spawn `content-strategist` to append three post ideas tailored to this week's data.");
  if (opts.forecast) optional.push("Spawn `forecaster` to add a 4-week projection vs the quarterly target.");
  if (opts.dryRun) optional.push("DRY RUN: skip calling save_digest and notify_slack. Just write the markdown.");
  if (opts.skipSupabase) optional.push("Skip save_digest.");
  if (opts.skipSlack) optional.push("Skip notify_slack.");

  return `Generate the ChudiFit weekly digest for ISO week ${week} (range ${start} to ${end}).

Step 1: Spawn these analyst sub-agents in PARALLEL via the Task tool:
- revenue-analyst (inputs: week=${week}, start=${start}, end=${end})
- booking-analyst (same inputs)
- reach-analyst (same inputs)
- inquiry-analyst (same inputs; will gracefully skip if Gmail not configured)
- client-analyst (same inputs; will gracefully skip if Obsidian not configured)
- partner-analyst (same inputs; will gracefully skip if Obsidian not configured)
${opts.forecast ? "- forecaster (input: week=" + week + ")" : ""}

Each writes a JSON file to ./scratch/.

Step 2: Once all analysts return, spawn the digest-writer sub-agent with:
- week=${week}
- start=${start}
- end=${end}
- digest_path=${digestPath}

The digest-writer reads every JSON in ./scratch/, composes the markdown using
./.claude/skills/weekly-digest/template.md, writes to digest_path, and calls
save_digest + notify_slack.

${optional.join("\n")}

Brand rules in CLAUDE.md are enforced by a PostToolUse hook. If it complains, FIX the
file then continue.

When you're done, print a one-line summary: "✓ Digest saved to <path>".`;
}

export async function runDigest(opts: CliOptions): Promise<void> {
  let week: string;
  let start: string;
  let end: string;

  if (opts.week === "current") {
    const r = rangeForCurrentWeek();
    week = isoWeekOf();
    start = r.start;
    end = r.end;
  } else if (opts.week === "last" || !opts.week) {
    const r = rangeForLastCompleteWeek();
    start = r.start;
    end = r.end;
    week = isoWeekOf(new Date(`${end}T12:00:00Z`));
  } else {
    const r = rangeForWeek(opts.week);
    week = opts.week;
    start = r.start;
    end = r.end;
  }

  const cwd = process.cwd();
  await mkdir(join(cwd, "scratch"), { recursive: true });
  await mkdir(join(cwd, "outputs"), { recursive: true });
  await mkdir(join(cwd, "outputs", "clients"), { recursive: true });
  await mkdir(join(cwd, "outputs", "partners"), { recursive: true });

  const digestPath = resolve(cwd, "outputs", digestFilenameForWeek(week));

  log.step(`ChudiFit digest: ${week} (${start} to ${end})`);
  log.info(`Output -> ${digestPath}`);
  if (opts.dryRun) log.warn("DRY RUN: Supabase + Slack will be skipped");
  if (opts.critique) log.info("Critic sub-agent enabled");
  if (opts.content) log.info("Content strategist enabled");
  if (opts.forecast) log.info("Forecaster enabled");

  const q = query({
    prompt: buildPrompt(week, start, end, opts, digestPath),
    options: {
      model: "claude-opus-4-7",
      cwd,
      settingSources: ["project"],
      mcpServers: { chudifit: chudifitServer },
      allowedTools: ALL_TOOLS,
      hooks: DIGEST_HOOKS,
    },
  });

  for await (const msg of q) {
    if (msg.type === "result") {
      if (msg.subtype === "success") {
        log.ok("Digest complete");
        if (msg.result) console.log(`\n${msg.result}\n`);
      } else {
        log.error("Run failed", msg);
        process.exitCode = 1;
      }
    }
    if (msg.type === "assistant" && msg.message?.content) {
      const text = msg.message.content
        .filter((b: any) => b.type === "text")
        .map((b: any) => b.text)
        .join("");
      if (text.trim()) log.info(text);
    }
  }
}
