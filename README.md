# chudifit-digest

Weekly KPI digest agent for ChudiFit. Pulls Stripe revenue, Calendly bookings, and Instagram reach via Windsor.ai. Compares week-over-week, flags anomalies, drops a digest in `./outputs/`, and stores history in Supabase.

Built on the Claude Agent SDK with custom MCP tools, sub-agents, and PostToolUse hooks.

## What you get

- One markdown digest per week, in `./outputs/digest-YYYY-WW.md`
- Historical numbers in Supabase (`digests` table) you can chart
- Anomaly detection against rolling 8-week mean and stddev
- Adversarial critique pass that challenges the draft before publish
- Per-client and per-partner views (Phase 3)
- Linear forecast vs. your quarterly target
- A dashboard that reads from Supabase: `bun run dashboard`

## Quickstart

```bash
bun install
cp .env.example .env       # fill in your keys
bun run scripts/seed.ts    # one-time: applies the Supabase migration
bun run digest             # generates last week's digest
```

Other modes:

```bash
bun run digest:current     # this week (partial)
bun run digest:dry         # don't write to Supabase
bun run digest:critique    # add the adversarial critic pass
bun run digest:full        # critique + content ideas + forecast
bun run backfill           # rebuild last 8 weeks of history
```

## Architecture

```
        Main agent (orchestrator)
        Reads CLAUDE.md, spawns sub-agents
                    │
   ┌──────┬─────────┼──────────┬──────────┬──────────┐
   ▼      ▼         ▼          ▼          ▼          ▼
revenue  booking  reach  inquiry   client    forecast
analyst  analyst  analyst analyst  analyst   sub-agent
   │      │         │       │         │         │
   ▼      ▼         ▼       ▼         ▼         ▼
 Stripe  Calendly  Windsor  Gmail   Obsidian  Supabase
                    │
                    ▼
              digest-writer (composes draft)
                    │
                    ▼  (if --critique)
                  critic (adversarial review)
                    │
                    ▼
            ./outputs/digest-YYYY-WW.md
                    │
                    ▼
            Supabase: digests table
```

## File layout

```
chudifit-digest/
├── CLAUDE.md                       # the brain
├── .claude/
│   ├── settings.json               # permissions
│   ├── agents/                     # 10 sub-agent definitions
│   └── skills/weekly-digest/       # template + skill
├── src/
│   ├── agent.ts                    # orchestrator
│   ├── cli.ts                      # CLI entry (parses --flags)
│   ├── tools/                      # 10 MCP tools
│   ├── hooks/brand-rules.ts        # post-write enforcement
│   └── lib/                        # dates, format, http, logger
├── scripts/
│   ├── backfill.ts                 # rebuild history
│   ├── seed.ts                     # apply DB migration
│   └── serve-dashboard.ts          # local HTTP for the dashboard
├── supabase/migrations/            # SQL migrations
├── dashboard/                      # vanilla HTML+Chart.js
├── tests/                          # bun test
├── .github/workflows/digest.yml    # weekly cron
└── outputs/                        # generated digests
```

## Customizing

- Brand rules live in `CLAUDE.md` and `src/hooks/brand-rules.ts`
- Thresholds (red flag levels) are in `src/lib/thresholds.ts`
- The digest template is `.claude/skills/weekly-digest/template.md`
- Add a sub-agent by dropping a `.md` file in `.claude/agents/`

## Scheduling

The included GitHub Action runs every Sunday 9 PM CT. Set these repo secrets:

- `ANTHROPIC_API_KEY`, `STRIPE_SECRET_KEY`, `CALENDLY_API_TOKEN`,
  `WINDSOR_AI_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SLACK_WEBHOOK_URL`

## Dashboard

```bash
bun run dashboard
# opens http://localhost:4321
```

Reads from Supabase, charts the last 26 weeks of revenue / bookings / reach.

## License

MIT
