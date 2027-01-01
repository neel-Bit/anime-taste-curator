import type { AnimeEntry, ListStatus } from "./types";

const STRIP_REGEX = /[\u200B-\u200D\uFEFF]/g;
const PUNCT_REGEX = /[^a-z0-9\s]/g;
const SPACE_REGEX = /\s+/g;

export function normalizeTitle(title: string): string {
  if (!title) return "";
  return title
    .replace(STRIP_REGEX, "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(tv\)/g, "")
    .replace(/season\s+(\d+)/g, "s$1")
    .replace(/[:\-–—]/g, " ")
    .replace(PUNCT_REGEX, "")
    .replace(SPACE_REGEX, " ")
    .trim();
}

export function normalizeStatus(raw: string | number | undefined | null): ListStatus {
  if (raw === undefined || raw === null) return "PLAN_TO_WATCH";
  const val = String(raw).trim().toLowerCase().replace(/[\s_-]+/g, " ");

  if (val === "1" || val === "watching" || val === "current" || val === "currently watching") {
    return "WATCHING";
  }
  if (val === "2" || val === "completed" || val === "complete" || val === "finished" || val === "watched") {
    return "COMPLETED";
  }
  if (val === "3" || val === "on hold" || val === "onhold" || val === "paused") {
    return "ON_HOLD";
  }
  if (val === "4" || val === "dropped" || val === "drop" || val === "abandoned") {
    return "DROPPED";
  }
  if (
    val === "6" ||
    val === "plan to watch" ||
    val === "ptw" ||
    val === "planning" ||
    val === "planned" ||
    val === "to watch"
  ) {
    return "PLAN_TO_WATCH";
  }
  return "PLAN_TO_WATCH";
}

export function statusLabel(status: ListStatus): string {
  switch (status) {
    case "COMPLETED":
      return "Completed";
    case "WATCHING":
      return "Watching";
    case "PLAN_TO_WATCH":
      return "Plan to Watch";
    case "ON_HOLD":
      return "On Hold";
    case "DROPPED":
      return "Dropped";
  }
}

export function makeEntryKey(entry: {
  malId?: number;
  anilistId?: number;
  title: string;
  index?: number;
}): string {
  if (entry.malId) return `mal:${entry.malId}`;
  if (entry.anilistId) return `al:${entry.anilistId}`;
  const norm = normalizeTitle(entry.title);
  return `t:${norm || "untitled"}${entry.index !== undefined ? `:${entry.index}` : ""}`;
}

export function deduplicateEntries(entries: AnimeEntry[]): AnimeEntry[] {
  const seenMal = new Set<number>();
  const seenAl = new Set<number>();
  const seenTitles = new Set<string>();
  const result: AnimeEntry[] = [];

  for (const entry of entries) {
    const norm = normalizeTitle(entry.title);
    if (!norm && !entry.malId && !entry.anilistId) continue;

    if (entry.malId && seenMal.has(entry.malId)) continue;
    if (entry.anilistId && seenAl.has(entry.anilistId)) continue;
    if (norm && seenTitles.has(norm)) continue;

    if (entry.malId) seenMal.add(entry.malId);
    if (entry.anilistId) seenAl.add(entry.anilistId);
    if (norm) seenTitles.add(norm);

    result.push({
      ...entry,
      key: entry.key || makeEntryKey(entry),
    });
  }

  return result;
}

export function parseScore(raw: string | number | undefined | null): number {
  if (raw === undefined || raw === null || raw === "") return 0;
  const cleaned = String(raw).trim().replace(/\/\s*10$/, "").replace(/\/\s*100$/, "");
  const num = Number.parseFloat(cleaned);
  if (Number.isNaN(num) || num <= 0) return 0;
  if (num > 10) return Math.min(10, Math.round(num / 10));
  return Math.min(10, Math.round(num * 10) / 10);
}

export function stripHtml(input?: string | null): string {
  if (!input) return "";
  return input
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}
