export function pctDelta(current: number, prior: number): number {
  if (prior === 0) return current === 0 ? 0 : 100;
  return ((current - prior) / prior) * 100;
}

export function formatPct(pct: number, digits = 1): string {
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(digits)}`;
}

export function formatUsd(cents: number): string {
  return cents.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export function formatInt(n: number): string {
  return n.toLocaleString("en-US");
}

export function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

export function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

export function stddev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  const variance = xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1);
  return Math.sqrt(variance);
}

export function zScore(value: number, xs: number[]): number | null {
  if (xs.length < 4) return null;
  const sd = stddev(xs);
  if (sd === 0) return null;
  return (value - mean(xs)) / sd;
}

export function linearSlope(xs: number[]): number {
  if (xs.length < 2) return 0;
  const n = xs.length;
  const indices = xs.map((_, i) => i);
  const xMean = mean(indices);
  const yMean = mean(xs);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (indices[i] - xMean) * (xs[i] - yMean);
    den += (indices[i] - xMean) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

export function projectNext(xs: number[], horizon: number): number {
  if (xs.length === 0) return 0;
  const slope = linearSlope(xs);
  const lastIdx = xs.length - 1;
  const intercept = mean(xs) - slope * mean(xs.map((_, i) => i));
  return slope * (lastIdx + horizon) + intercept;
}
