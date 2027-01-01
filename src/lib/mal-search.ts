import { getMalClientId } from "./mal-config";
import { getCached, setCached } from "./rate-limit";
import type { AnimeMetadata } from "./types";

const MAL_API_BASE = "https://api.myanimelist.net/v2";
const CACHE_TTL_HIT = 1000 * 60 * 60; // 1 hour
const CACHE_TTL_MISS = 1000 * 60 * 5; // 5 minutes
const MISS_SENTINEL = { __miss: true } as const;

interface MalSearchNode {
  id: number;
  title: string;
  alternative_titles?: { en?: string; ja?: string };
  main_picture?: { medium?: string; large?: string };
  num_episodes?: number;
  studios?: { id: number; name: string }[];
  genres?: { id: number; name: string }[];
  mean?: number;
  popularity?: number;
  start_season?: { year?: number; season?: string };
  media_type?: string;
  synopsis?: string;
  status?: string;
}

function mapMalNodeToMetadata(node: MalSearchNode): AnimeMetadata {
  const statusMap: Record<string, string> = {
    finished_airing: "FINISHED",
    currently_airing: "RELEASING",
    not_yet_aired: "NOT_YET_RELEASED",
  };
  return {
    malId: node.id,
    title: node.alternative_titles?.en || node.title,
    titleEnglish: node.alternative_titles?.en || undefined,
    titleNative: node.alternative_titles?.ja || undefined,
    format: node.media_type ? node.media_type.toUpperCase() : undefined,
    seasonYear: node.start_season?.year,
    episodes: node.num_episodes || null,
    status: (node.status && statusMap[node.status]) || node.status?.toUpperCase(),
    coverImage: node.main_picture?.large || node.main_picture?.medium,
    averageScore: node.mean ? Math.round(node.mean * 10) : undefined,
    popularityRank: node.popularity,
    genres: (node.genres ?? []).map((g) => g.name),
    tags: [],
    studios: (node.studios ?? []).map((s) => s.name),
    staff: [],
    synopsis: node.synopsis?.slice(0, 700),
    siteUrl: `https://myanimelist.net/anime/${node.id}`,
    malUrl: `https://myanimelist.net/anime/${node.id}`,
  };
}

/**
 * Fallback title search using MyAnimeList Official API v2.
 * Runs with bounded concurrency so Rank PTW stays fast and resilient even when
 * AniList temporarily rate-limits shared Vercel egress IPs.
 */
export async function searchMalAnimeByTitles(
  titles: string[]
): Promise<Map<string, AnimeMetadata>> {
  const result = new Map<string, AnimeMetadata>();
  const clientId = getMalClientId();
  if (!clientId) return result;

  const missing: string[] = [];
  const seen = new Set<string>();

  for (const raw of titles) {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);

    const cached = getCached<AnimeMetadata | typeof MISS_SENTINEL>(`mal:search:${key}`);
    if (cached) {
      if (!("__miss" in cached)) result.set(key, cached);
    } else {
      missing.push(clean);
    }
  }

  const fields =
    "id,title,alternative_titles,main_picture,num_episodes,studios,genres,mean,popularity,start_season,media_type,synopsis,status";
  const concurrency = 6;

  for (let i = 0; i < missing.length; i += concurrency) {
    const batch = missing.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (title) => {
        const key = title.toLowerCase();
        try {
          const url = `${MAL_API_BASE}/anime?q=${encodeURIComponent(title)}&limit=1&fields=${encodeURIComponent(fields)}`;
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6000);
          try {
            const res = await fetch(url, {
              headers: { "X-MAL-CLIENT-ID": clientId },
              signal: controller.signal,
              cache: "no-store",
            });
            if (!res.ok) return;
            const json = (await res.json()) as { data?: { node?: MalSearchNode }[] };
            const node = json.data?.[0]?.node;
            if (node) {
              const mapped = mapMalNodeToMetadata(node);
              result.set(key, mapped);
              setCached(`mal:search:${key}`, mapped, CACHE_TTL_HIT);
            } else {
              setCached(`mal:search:${key}`, MISS_SENTINEL, CACHE_TTL_MISS);
            }
          } finally {
            clearTimeout(timer);
          }
        } catch {
          // continue gracefully with remaining titles
        }
      })
    );
  }

  return result;
}
