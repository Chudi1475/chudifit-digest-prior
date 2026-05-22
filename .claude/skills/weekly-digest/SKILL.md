---
name: weekly-digest
description: Generate the ChudiFit weekly KPI digest from analyst outputs
---

When invoked, you write a ChudiFit weekly KPI digest.

1. Read every JSON in `./scratch/` (analyst outputs)
2. Read the template at `./template.md` (relative to this skill)
3. Fill in the template, dropping any section whose source JSON is missing
4. Write to the digest path passed in your prompt (e.g. `./outputs/digest-2026-21.md`)
5. Call `save_digest` to persist summary numbers to Supabase
6. If Slack is configured, call `notify_slack` with the one-line summary

Brand rules in `CLAUDE.md` apply. Hooks will enforce them.
