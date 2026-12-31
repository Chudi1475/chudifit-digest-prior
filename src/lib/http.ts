export interface FetchOptions {
  retries?: number;
  backoffMs?: number;
  timeoutMs?: number;
}

class NonRetryableHttpError extends Error {}

export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  opts: FetchOptions = {}
): Promise<T> {
  const retries = opts.retries ?? 3;
  const backoff = opts.backoffMs ?? 500;
  const timeout = opts.timeoutMs ?? 15_000;

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      if (!res.ok) {
        const body = await res.text();
        throw new NonRetryableHttpError(`HTTP ${res.status} for ${url}: ${body.slice(0, 300)}`);
      }
      return (await res.json()) as T;
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof NonRetryableHttpError) throw err;
      lastErr = err;
      if (attempt === retries) break;
      await sleep(backoff * 2 ** attempt);
    }
  }
  throw lastErr;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export function optionalEnv(name: string): string | undefined {
  const v = process.env[name];
  return v && v.length > 0 ? v : undefined;
}
