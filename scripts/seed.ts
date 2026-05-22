import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { requireEnv } from "../src/lib/http.ts";
import { log } from "../src/lib/logger.ts";

async function main() {
  const supa = requireEnv("SUPABASE_URL");
  const key = requireEnv("SUPABASE_SERVICE_KEY");

  const sqlPath = join(process.cwd(), "supabase", "migrations", "001_init.sql");
  const sql = await readFile(sqlPath, "utf-8");
  log.step(`Applying migration: ${sqlPath}`);

  const res = await fetch(`${supa}/rest/v1/rpc/exec_sql`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!res.ok && res.status !== 404) {
    log.error(`Migration via RPC failed: ${res.status}`);
    log.info("Run the SQL manually in the Supabase SQL editor:");
    console.log(`\n${sql}\n`);
    return;
  }

  if (res.status === 404) {
    log.warn("No exec_sql RPC available. Paste this into the Supabase SQL editor:");
    console.log(`\n${sql}\n`);
    return;
  }

  log.ok("Migration applied");
}

main().catch((err) => {
  log.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
