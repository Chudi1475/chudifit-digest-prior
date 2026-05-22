import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { requireEnv } from "../src/lib/http.ts";
import { log } from "../src/lib/logger.ts";

const PORT = Number(process.env.DASHBOARD_PORT ?? 4321);

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

async function fetchDigests(): Promise<any[]> {
  const supa = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!supa || !key) return [];
  try {
    const res = await fetch(
      `${supa}/rest/v1/digests?select=*&order=range_start.asc&limit=26`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } }
    );
    if (!res.ok) return [];
    return (await res.json()) as any[];
  } catch {
    return [];
  }
}

async function fetchOutputs(): Promise<string[]> {
  const { readdir } = await import("node:fs/promises");
  try {
    const files = await readdir(join(process.cwd(), "outputs"));
    return files.filter((f) => f.startsWith("digest-") && f.endsWith(".md"));
  } catch {
    return [];
  }
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/api/digests") {
      const digests = await fetchDigests();
      return new Response(JSON.stringify(digests), {
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.pathname === "/api/outputs") {
      const files = await fetchOutputs();
      return new Response(JSON.stringify(files), {
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.pathname.startsWith("/outputs/")) {
      const file = url.pathname.replace(/^\/outputs\//, "");
      try {
        const content = await readFile(join(process.cwd(), "outputs", file), "utf-8");
        return new Response(content, { headers: { "Content-Type": "text/markdown" } });
      } catch {
        return new Response("Not found", { status: 404 });
      }
    }

    let path = url.pathname === "/" ? "/index.html" : url.pathname;
    const ext = path.match(/\.\w+$/)?.[0] ?? ".html";
    try {
      const content = await readFile(join(process.cwd(), "dashboard", path.slice(1)));
      return new Response(content, {
        headers: { "Content-Type": TYPES[ext] ?? "application/octet-stream" },
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  },
});

log.ok(`Dashboard on http://localhost:${server.port}`);
