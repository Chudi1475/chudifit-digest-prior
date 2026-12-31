import { describe, expect, test } from "bun:test";
import { DIGEST_HOOKS } from "../src/agent.ts";
import { brandRulesHook } from "../src/hooks/brand-rules.ts";

describe("DIGEST_HOOKS", () => {
  test("every hook event maps to an array of matchers", () => {
    for (const [event, matchers] of Object.entries(DIGEST_HOOKS ?? {})) {
      expect(Array.isArray(matchers)).toBe(true);
      for (const m of matchers ?? []) {
        expect(Array.isArray(m.hooks)).toBe(true);
        expect(m.hooks.length).toBeGreaterThan(0);
      }
      expect(event).toBeTruthy();
    }
  });

  test("brand rules run after Write and Edit", () => {
    const post = DIGEST_HOOKS?.PostToolUse ?? [];
    const m = post.find((x) => x.hooks.includes(brandRulesHook));
    expect(m).toBeDefined();
    expect(new RegExp(`^(${m!.matcher})$`).test("Write")).toBe(true);
    expect(new RegExp(`^(${m!.matcher})$`).test("Edit")).toBe(true);
  });

  test("hook ignores non PostToolUse events", async () => {
    const res = await brandRulesHook(
      { hook_event_name: "PreToolUse", tool_name: "Write", tool_input: { file_path: "/nope.md" } } as any,
      undefined,
      { signal: new AbortController().signal }
    );
    expect(res).toEqual({});
  });
});
