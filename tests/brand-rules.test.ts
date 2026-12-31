import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import type { HookInput } from "@anthropic-ai/claude-agent-sdk";
import { brandRulesHook } from "../src/hooks/brand-rules.ts";
import { writeFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const tmpDir = join(process.cwd(), "scratch", "brand-rules-test");

beforeAll(async () => {
  await mkdir(tmpDir, { recursive: true });
});

afterAll(async () => {
  await rm(tmpDir, { recursive: true, force: true });
});

function writeInput(path: string): HookInput {
  return {
    hook_event_name: "PostToolUse",
    tool_name: "Write",
    tool_input: { file_path: path },
  } as unknown as HookInput;
}

async function runHook(content: string, name = "doc.md"): Promise<string | undefined> {
  const path = join(tmpDir, name);
  await writeFile(path, content, "utf-8");
  const res = await brandRulesHook(writeInput(path), undefined, { signal: new AbortController().signal });
  return (res as any)?.systemMessage;
}

describe("brandRulesHook", () => {
  test("clean content returns no issues", async () => {
    const msg = await runHook("# ChudiFit Weekly Digest\n\nRevenue is up.");
    expect(msg).toBeUndefined();
  });

  test("em dash flagged", async () => {
    const msg = await runHook("Revenue — up 12%.");
    expect(msg).toBeDefined();
    expect(msg!).toContain("Em dash");
  });

  test("wrong brand spelling flagged", async () => {
    const msg = await runHook("# Chudifit Weekly Digest\n\nHi.");
    expect(msg).toBeDefined();
    expect(msg!).toContain("ChudiFit");
  });

  test("corporate filler flagged", async () => {
    const msg = await runHook("Time to leverage our synergy.");
    expect(msg).toBeDefined();
  });

  test("ignores non-markdown files", async () => {
    const msg = await runHook("// some — code", "code.ts");
    expect(msg).toBeUndefined();
  });

  test("ignores .claude/ paths", async () => {
    const path = join(tmpDir, ".claude", "agents", "x.md");
    await mkdir(join(tmpDir, ".claude", "agents"), { recursive: true });
    await writeFile(path, "this has an em dash —", "utf-8");
    const res = await brandRulesHook(writeInput(path), undefined, {
      signal: new AbortController().signal,
    });
    expect((res as any)?.systemMessage).toBeUndefined();
  });
});
