import type { HookCallback } from "@anthropic-ai/claude-agent-sdk";
import { readFile } from "node:fs/promises";

const FORBIDDEN_PHRASES = [
  /\bsynergy\b/i,
  /\bleverage\b/i,
  /\bmoving forward\b/i,
  /\bcircle back\b/i,
  /\blow-hanging fruit\b/i,
  /\btouch base\b/i,
];

export const brandRulesHook: HookCallback = async (input) => {
  if (input.hook_event_name !== "PostToolUse") return {};
  const isWriteLike = input.tool_name === "Write" || input.tool_name === "Edit";
  if (!isWriteLike) return {};

  const path = (input.tool_input as any)?.file_path;
  if (!path || typeof path !== "string") return {};
  if (!path.endsWith(".md")) return {};
  if (path.includes(".claude/") || path.includes(".claude\\")) return {};

  let content: string;
  try {
    content = await readFile(path, "utf-8");
  } catch {
    return {};
  }

  const issues: string[] = [];

  if (content.includes("—")) {
    issues.push("Em dash (—) found. Replace with colon, parentheses, or two sentences.");
  }
  if (content.includes("–")) {
    issues.push("En dash (–) found. Use hyphen or 'to'.");
  }
  const badSpelling = content.match(/Chu[Dd]i[Ff]it|Chu Di Fit|Chudi Fit|CHUDIFIT/g);
  if (badSpelling) {
    const wrong = [...new Set(badSpelling)].filter((s) => s !== "ChudiFit");
    if (wrong.length > 0) {
      issues.push(`Brand spelled wrong: ${wrong.join(", ")}. Must be exactly 'ChudiFit'.`);
    }
  }
  for (const re of FORBIDDEN_PHRASES) {
    const m = content.match(re);
    if (m) issues.push(`Corporate filler "${m[0]}" found. Rewrite plainly.`);
  }

  if (path.includes("/outputs/") || path.includes("\\outputs\\")) {
    const wordCount = content.trim().split(/\s+/).length;
    if (wordCount > 600) {
      issues.push(`Digest is ${wordCount} words. Aim for 250-450. Tighten it.`);
    }
  }

  if (issues.length > 0) {
    return {
      systemMessage:
        `Brand rule violations in ${path}:\n` +
        issues.map((i) => `- ${i}`).join("\n") +
        `\nEdit the file to fix before continuing.`,
    };
  }
  return {};
};
