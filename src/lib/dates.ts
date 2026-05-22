import type { DateRange } from "../types.ts";

export function isoWeekOf(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function priorIsoWeek(week: string): string {
  const [yearStr, wStr] = week.split("-W");
  const year = Number(yearStr);
  const w = Number(wStr);
  if (w > 1) return `${year}-W${String(w - 1).padStart(2, "0")}`;
  return `${year - 1}-W${String(weeksInYear(year - 1)).padStart(2, "0")}`;
}

export function weeksInYear(year: number): number {
  const d = new Date(Date.UTC(year, 11, 31));
  const week = isoWeekOf(d);
  const w = Number(week.split("-W")[1]);
  return w === 1 ? 52 : w;
}

export function rangeForLastCompleteWeek(now: Date = new Date()): DateRange {
  const day = now.getUTCDay();
  const lastSun = new Date(now);
  lastSun.setUTCDate(now.getUTCDate() - (day === 0 ? 7 : day));
  const lastMon = new Date(lastSun);
  lastMon.setUTCDate(lastSun.getUTCDate() - 6);
  return {
    start: toIsoDate(lastMon),
    end: toIsoDate(lastSun),
  };
}

export function rangeForCurrentWeek(now: Date = new Date()): DateRange {
  const day = now.getUTCDay();
  const mon = new Date(now);
  mon.setUTCDate(now.getUTCDate() - ((day + 6) % 7));
  return {
    start: toIsoDate(mon),
    end: toIsoDate(now),
  };
}

export function rangeForWeek(week: string): DateRange {
  const [yearStr, wStr] = week.split("-W");
  const year = Number(yearStr);
  const w = Number(wStr);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const mondayWeek1 = new Date(jan4);
  mondayWeek1.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));
  const mon = new Date(mondayWeek1);
  mon.setUTCDate(mondayWeek1.getUTCDate() + (w - 1) * 7);
  const sun = new Date(mon);
  sun.setUTCDate(mon.getUTCDate() + 6);
  return { start: toIsoDate(mon), end: toIsoDate(sun) };
}

export function toIsoDate(d: Date): string {
  return d.toISOString().split("T")[0];
}

export function digestFilenameForWeek(week: string): string {
  return `digest-${week.replace("-W", "-")}.md`;
}
