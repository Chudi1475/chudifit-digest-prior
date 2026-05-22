import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { optionalEnv } from "../lib/http.ts";

export const notifySlack = tool(
  "notify_slack",
  "Post a message to Slack via incoming webhook. Skipped silently if SLACK_WEBHOOK_URL not set.",
  {
    text: z.string().describe("Plain-text or simple Markdown body"),
    blocks: z.array(z.any()).optional().describe("Slack Block Kit blocks (optional)"),
  },
  async ({ text, blocks }) => {
    const webhook = optionalEnv("SLACK_WEBHOOK_URL");
    if (!webhook) {
      return {
        content: [{ type: "text" as const, text: "Slack not configured; skipped" }],
      };
    }
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, blocks }),
    });
    return {
      content: [
        {
          type: "text" as const,
          text: res.ok ? "Posted to Slack" : `Slack post failed: ${res.status}`,
        },
      ],
    };
  }
);
