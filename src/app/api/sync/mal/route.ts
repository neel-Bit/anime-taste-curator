import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchAniListMediaByMalIds } from "@/lib/anilist";
import { normalizeStatus } from "@/lib/normalize";
import { fetchWithRetry } from "@/lib/rate-limit";
import type { AnimeEntry, ConnectedAccount } from "@/lib/types";

const MAL_API_BASE = "https://api.myanimelist.net/v2";

const BodySchema = z.object({
  username: z.string().trim().min(1).max(60).optional(),
  enrichMetadata: z.boolean().optional().default(true),
});

interface MalListNode {
  node: {
    id: number;
    title: string;
    main_picture?: { medium?: string; large?: string };
    num_episodes?: number;
    studios?: { id: number; name: string }[];
    genres?: { id: number; name: string }[];
    mean?: number;
    popularity?: number;
    media_type?: string;
    start_season?: { year?: number; season?: string };
    synopsis?: string;
  };
  list_status: {
    status: string;
    score: number;
    num_episodes_watched: number;
    updated_at?: string;
    finish_date?: string;
    tags?: string[];
    comments?: string;
  };
}

interface MalListResponse {
  data?: MalListNode[];
  paging?: { next?: string };
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json().catch(() => ({}));
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const oauthToken = req.cookies.get("kura_mal_token")?.value;
    const oauthUserCookie = req.cookies.get("kura_mal_user")?.value;
    let cookieUsername: string | undefined;
    let cookieAvatar: string | undefined;
    if (oauthUserCookie) {
      try {
        const parsedCookie = JSON.parse(oauthUserCookie) as { username?: string; avatarUrl?: string };
        cookieUsername = parsedCookie.username;
        cookieAvatar = parsedCookie.avatarUrl;
      } catch {
        // ignore bad cookie
      }
    }

    const headerClientId = req.headers.get("x-mal-client-id")?.trim();
    const clientId = headerClientId || process.env.MAL_CLIENT_ID?.trim();
    const targetUsername = parsed.data.username || cookieUsername;

    if (!targetUsername) {
      return NextResponse.json({ error: "Enter a MyAnimeList username to sync." }, { status: 400 });
    }

    const useOAuth =
      Boolean(oauthToken) &&
      (!parsed.data.username || parsed.data.username.toLowerCase() === cookieUsername?.toLowerCase());

    if (!useOAuth && !clientId) {
      return NextResponse.json(
        {
          error:
            "MyAnimeList API v2 requires a free MAL Client ID. Add MAL_CLIENT_ID to your server environment variables, click 'API Keys' to enter your own Client ID in-browser, or use AniList / XML export.",
          code: "MISSING_MAL_CLIENT_ID",
        },
        { status: 400 }
      );
    }

    const headers: Record<string, string> = useOAuth
      ? { Authorization: `Bearer ${oauthToken}` }
      : { "X-MAL-CLIENT-ID": clientId! };

    const fields =
      "list_status{status,score,num_episodes_watched,updated_at,tags,comments,finish_date},num_episodes,studios,genres,mean,popularity,start_season,media_type,synopsis";
    const userPath = useOAuth && targetUsername === cookieUsername ? "@me" : encodeURIComponent(targetUsername);
    let nextUrl: string | undefined = `${MAL_API_BASE}/users/${userPath}/animelist?fields=${encodeURIComponent(
      fields
    )}&limit=1000&nsfw=false`;

    const allNodes: MalListNode[] = [];
    let pages = 0;
    const maxPages = 5;

    while (nextUrl && pages < maxPages) {
      pages++;
      const res = await fetchWithRetry(nextUrl, { headers, cache: "no-store" });
      if (res.status === 404) {
        return NextResponse.json(
          { error: `MyAnimeList user "${targetUsername}" was not found or their list is private.` },
          { status: 404 }
        );
      }
      if (res.status === 403 || res.status === 401) {
        return NextResponse.json(
          {
            error:
              "MyAnimeList denied access. Check that your MAL Client ID is valid or connect via OAuth2 for private lists.",
          },
          { status: res.status }
        );
      }
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        return NextResponse.json(
          { error: `MyAnimeList API error (${res.status}): ${text.slice(0, 180)}` },
          { status: 502 }
        );
      }

      const json = (await res.json()) as MalListResponse;
      allNodes.push(...(json.data ?? []));
      nextUrl = json.paging?.next;
    }

    const entries: AnimeEntry[] = allNodes.map((item) => {
      const status = normalizeStatus(item.list_status?.status);
      const score = item.list_status?.score ?? 0;
      const updatedUnix = item.list_status?.updated_at
        ? Math.floor(Date.parse(item.list_status.updated_at) / 1000)
        : undefined;
      const tags = item.list_status?.tags ?? [];

      return {
        key: `mal:${item.node.id}`,
        malId: item.node.id,
        title: item.node.title,
        status,
        score,
        episodesWatched: item.list_status?.num_episodes_watched ?? 0,
        totalEpisodes: item.node.num_episodes || null,
        finishDate: item.list_status?.finish_date || undefined,
        updatedAt: Number.isNaN(updatedUnix ?? NaN) ? undefined : updatedUnix,
        tags,
        notes: item.list_status?.comments || tags.join(", ") || undefined,
        appealNote: tags.slice(0, 3).join(", ") || undefined,
        isFavorite: score >= 9 || tags.some((t) => /fav|masterpiece/i.test(t)),
        metadata: {
          malId: item.node.id,
          title: item.node.title,
          format: item.node.media_type?.toUpperCase(),
          seasonYear: item.node.start_season?.year,
          episodes: item.node.num_episodes || null,
          coverImage: item.node.main_picture?.large || item.node.main_picture?.medium,
          averageScore: item.node.mean ? Math.round(item.node.mean * 10) : undefined,
          popularityRank: item.node.popularity,
          genres: (item.node.genres ?? []).map((g) => g.name),
          tags: [],
          studios: (item.node.studios ?? []).map((s) => s.name),
          staff: [],
          synopsis: item.node.synopsis?.slice(0, 700),
          malUrl: `https://myanimelist.net/anime/${item.node.id}`,
        },
      };
    });

    // Enrich top favorites, dislikes, recent watches, and top PTW via AniList for staff & community tags
    if (parsed.data.enrichMetadata && entries.length > 0) {
      const importantIds = new Set<number>();
      entries
        .filter((e) => e.score >= 8 || e.isFavorite)
        .slice(0, 25)
        .forEach((e) => e.malId && importantIds.add(e.malId));
      entries
        .filter((e) => e.status === "DROPPED" || (e.score > 0 && e.score <= 5))
        .slice(0, 12)
        .forEach((e) => e.malId && importantIds.add(e.malId));
      entries
        .filter((e) => e.status === "PLAN_TO_WATCH")
        .slice(0, 25)
        .forEach((e) => e.malId && importantIds.add(e.malId));

      const enrichedMap = await fetchAniListMediaByMalIds(Array.from(importantIds));
      for (const entry of entries) {
        if (!entry.malId) continue;
        const enriched = enrichedMap.get(entry.malId);
        if (!enriched) continue;
        entry.anilistId = enriched.anilistId;
        entry.metadata = {
          ...entry.metadata,
          ...enriched,
          coverImage: enriched.coverImage || entry.metadata?.coverImage,
          popularityRank: entry.metadata?.popularityRank ?? enriched.popularityRank,
          studios: enriched.studios?.length ? enriched.studios : entry.metadata?.studios ?? [],
          genres: enriched.genres?.length ? enriched.genres : entry.metadata?.genres ?? [],
        };
      }
    }

    const account: ConnectedAccount = {
      provider: "mal",
      username: targetUsername,
      avatarUrl: useOAuth ? cookieAvatar : undefined,
      authMode: useOAuth ? "oauth" : "public",
      syncedAt: Date.now(),
      totalEntries: entries.length,
    };

    return NextResponse.json({ account, entries });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to sync MyAnimeList account." },
      { status: 500 }
    );
  }
}
