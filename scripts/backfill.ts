import { runDigest } from "../src/agent.ts";
import { log } from "../src/lib/logger.ts";
import { isoWeekOf, priorIsoWeek } from "../src/lib/dates.ts";

async function main() {
  const weeksArg = process.argv.includes("--weeks")
    ? Number(process.argv[process.argv.indexOf("--weeks") + 1])
    : 8;

  let week = priorIsoWeek(isoWeekOf());
  const weeks: string[] = [];
  for (let i = 0; i < weeksArg; i++) {
    weeks.push(week);
    week = priorIsoWeek(week);
  }
  weeks.reverse();

  log.step(`Backfilling ${weeksArg} weeks: ${weeks[0]} -> ${weeks[weeks.length - 1]}`);

  for (const w of weeks) {
    try {
      log.step(`Week ${w}`);
      await runDigest({
        week: w,
        dryRun: false,
        critique: false,
        content: false,
        forecast: false,
        skipSupabase: false,
        skipSlack: true,
      });
    } catch (err) {
      log.error(`Week ${w} failed`, err instanceof Error ? err.message : err);
    }
  }

  log.ok(`Backfill done. Generated ${weeks.length} digests.`);
}

main().catch((err) => {
  log.error("Backfill failed:", err);
  process.exit(1);
});
