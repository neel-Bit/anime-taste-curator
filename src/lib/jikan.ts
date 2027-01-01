import { fetchWithRetry, getCached, jikanQueue, setCached } from "./rate-limit";
import type { AnimeMetadata } from "./types";

const JIKAN_BASE = "https://api.jikan.moe/v4";
const CACHE_TTL = 1000 * 60 * 60 * 6; // 6 hours

interface JikanAnime {
  mal_id: number;
  title: string;
  title_english?: string | null;
  title_japanese?: string | null;
  type?: string | null;
  episodes?: number | null;
  year?: number | null;
  aired?: { prop?: { from?: { year?: number | null } } };
  score?: number | null;
  popularity?: number | null;
  members?: number | null;
  status?: string | null;
  synopsis?: string | null;
  images?: { jpg?: { large_image_url?: string; image_url?: string } };
  genres?: { name: string }[];
  themes?: { name: string }[];
  studios?: { name: string }[];
  trailer?: { youtube_id?: string | null; images?: { large_image_url?: string } };
  url?: string | null;
}

function mapJikanAnime(item: JikanAnime): AnimeMetadata {
  return {
    malId: item.mal_id,
    title: item.title_english || item.title,
    titleEnglish: item.title_english ?? undefined,
    titleNative: item.title_japanese ?? undefined,
    format: item.type ?? undefined,
    seasonYear: item.year ?? item.aired?.prop?.from?.year ?? undefined,
    episodes: item.episodes ?? null,
    status: item.status ?? undefined,
    coverImage: item.images?.jpg?.large_image_url || item.images?.jpg?.image_url,
    averageScore: item.score ? Math.round(item.score * 10) : undefined,
    popularity: item.members ?? undefined,
    popularityRank: item.popularity ?? undefined,
    genres: (item.genres ?? []).map((g) => g.name),
    tags: (item.themes ?? []).map((t) => ({ name: t.name, rank: 70 })),
    studios: (item.studios ?? []).map((s) => s.name),
    staff: [],
    synopsis: item.synopsis?.slice(0, 700) ?? undefined,
    trailer: item.trailer?.youtube_id
      ? {
          id: item.trailer.youtube_id,
          site: "youtube",
          thumbnail: item.trailer.images?.large_image_url,
        }
      : null,
    malUrl: item.url ?? `https://myanimelist.net/anime/${item.mal_id}`,
  };
}

export async function fetchJikanRecommendations(malId: number): Promise<AnimeMetadata[]> {
  const cacheKey = `jikan:recs:${malId}`;
  const cached = getCached<AnimeMetadata[]>(cacheKey);
  if (cached) return cached;

  try {
    return await jikanQueue.schedule(async () => {
      const res = await fetchWithRetry(`${JIKAN_BASE}/anime/${malId}/recommendations`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) return [];
      const json = (await res.json()) as {
        data?: { entry?: { mal_id: number; title: string; images?: { jpg?: { large_image_url?: string } }; url?: string } }[];
      };
      const items: AnimeMetadata[] = (json.data ?? [])
        .slice(0, 6)
        .map((r) => ({
          malId: r.entry?.mal_id,
          title: r.entry?.title ?? "Untitled",
          coverImage: r.entry?.images?.jpg?.large_image_url,
          malUrl: r.entry?.url,
          genres: [],
          tags: [],
          studios: ["Unknown Studio"],
          staff: [],
        }));
      setCached(cacheKey, items, CACHE_TTL);
      return items;
    });
  } catch {
    return [];
  }
}

export async function fetchJikanAnimeById(malId: number): Promise<AnimeMetadata | null> {
  const cacheKey = `jikan:anime:${malId}`;
  const cached = getCached<AnimeMetadata>(cacheKey);
  if (cached) return cached;

  try {
    return await jikanQueue.schedule(async () => {
      const res = await fetchWithRetry(`${JIKAN_BASE}/anime/${malId}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { data?: JikanAnime };
      if (!json.data) return null;
      const mapped = mapJikanAnime(json.data);
      setCached(cacheKey, mapped, CACHE_TTL);
      return mapped;
    });
  } catch {
    return null;
  }
}
