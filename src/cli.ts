import { runDigest } from "./agent.ts";
import { log } from "./lib/logger.ts";
import type { CliOptions } from "./types.ts";

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    week: "last",
    dryRun: false,
    critique: false,
    content: false,
    forecast: false,
    skipSupabase: false,
    skipSlack: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case "--week":
        opts.week = argv[++i] ?? "last";
        break;
      case "--dry-run":
        opts.dryRun = true;
        opts.skipSupabase = true;
        opts.skipSlack = true;
        break;
      case "--critique":
        opts.critique = true;
        break;
      case "--content":
        opts.content = true;
        break;
      case "--forecast":
        opts.forecast = true;
        break;
      case "--skip-supabase":
        opts.skipSupabase = true;
        break;
      case "--skip-slack":
        opts.skipSlack = true;
        break;
      case "-h":
      case "--help":
        printHelp();
        process.exit(0);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`chudifit-digest

Usage: bun run digest [flags]

Flags:
  --week <iso|last|current>   Which week to digest (default: last)
  --dry-run                   Skip Supabase + Slack writes
  --critique                  Run adversarial critic over the draft
  --content                   Append three content ideas tailored to the data
  --forecast                  Add a 4-week revenue/bookings/reach projection
  --skip-supabase             Skip save_digest
  --skip-slack                Skip notify_slack
  -h, --help                  Show this

Examples:
  bun run digest
  bun run digest --week 2026-W21 --critique
  bun run digest --week current --dry-run
  bun run digest --critique --content --forecast
`);
}

const opts = parseArgs(process.argv.slice(2));

runDigest(opts).catch((err) => {
  log.error("Agent failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
