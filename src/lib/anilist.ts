import { anilistQueue, fetchWithRetry, getCached, setCached } from "./rate-limit";
import { normalizeStatus, stripHtml } from "./normalize";
import type { AnimeEntry, AnimeMetadata, ListStatus, StaffMember } from "./types";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const CACHE_TTL_MEDIA = 1000 * 60 * 60; // 1 hour
const CACHE_TTL_LIST = 1000 * 60 * 5; // 5 minutes

export interface RawAniListMedia {
  id: number;
  idMal?: number | null;
  title: {
    romaji?: string | null;
    english?: string | null;
    native?: string | null;
  };
  format?: string | null;
  seasonYear?: number | null;
  startDate?: { year?: number | null } | null;
  episodes?: number | null;
  status?: string | null;
  coverImage?: {
    extraLarge?: string | null;
    large?: string | null;
  } | null;
  bannerImage?: string | null;
  averageScore?: number | null;
  popularity?: number | null;
  rankings?: { rank: number; type: string; allTime: boolean }[] | null;
  genres?: string[] | null;
  tags?: { name: string; rank?: number; isMediaSpoiler?: boolean }[] | null;
  studios?: { nodes?: { name: string; isAnimationStudio?: boolean }[] } | null;
  staff?: {
    edges?: {
      role?: string | null;
      node?: { id?: number; name?: { full?: string | null } | null } | null;
    }[];
  } | null;
  description?: string | null;
  trailer?: { id?: string | null; site?: string | null; thumbnail?: string | null } | null;
  siteUrl?: string | null;
}

const MEDIA_FRAGMENT = `
  id
  idMal
  title { romaji english native }
  format
  seasonYear
  startDate { year }
  episodes
  status
  coverImage { extraLarge large }
  bannerImage
  averageScore
  popularity
  rankings { rank type allTime }
  genres
  tags { name rank isMediaSpoiler }
  studios(isMain: true) { nodes { name isAnimationStudio } }
  staff(sort: RELEVANCE, perPage: 10) {
    edges {
      role
      node { id name { full } }
    }
  }
  description(asHtml: false)
  trailer { id site thumbnail }
  siteUrl
`;

const KEY_ROLE_PATTERN = /director|series composition|original creator|script|screenplay|character design|music/i;

export function mapAniListMedia(media: RawAniListMedia): AnimeMetadata {
  const popularityRanking = media.rankings?.find(
    (r) => r.type === "POPULAR" && r.allTime
  )?.rank;

  const staff: StaffMember[] = [];
  const seenStaff = new Set<string>();
  for (const edge of media.staff?.edges ?? []) {
    const name = edge.node?.name?.full?.trim();
    const role = edge.role?.trim() ?? "";
    if (!name || !KEY_ROLE_PATTERN.test(role)) continue;
    const dedupeKey = `${name}:${role}`.toLowerCase();
    if (seenStaff.has(dedupeKey)) continue;
    seenStaff.add(dedupeKey);
    staff.push({ id: edge.node?.id, name, role });
  }

  const studios = (media.studios?.nodes ?? [])
    .map((s) => s.name?.trim())
    .filter((n): n is string => Boolean(n));

  const tags = (media.tags ?? [])
    .filter((t) => !t.isMediaSpoiler && (t.rank ?? 0) >= 50)
    .slice(0, 12)
    .map((t) => ({ name: t.name, rank: t.rank, isMediaSpoiler: t.isMediaSpoiler }));

  return {
    anilistId: media.id,
    malId: media.idMal ?? undefined,
    title: media.title.english || media.title.romaji || media.title.native || "Untitled",
    titleEnglish: media.title.english ?? undefined,
    titleNative: media.title.native ?? undefined,
    format: media.format ?? undefined,
    seasonYear: media.seasonYear ?? media.startDate?.year ?? undefined,
    episodes: media.episodes ?? null,
    status: media.status ?? undefined,
    coverImage: media.coverImage?.extraLarge || media.coverImage?.large || undefined,
    bannerImage: media.bannerImage ?? undefined,
    averageScore: media.averageScore ?? undefined,
    popularity: media.popularity ?? undefined,
    popularityRank: popularityRanking,
    genres: media.genres ?? [],
    tags,
    studios: studios.length > 0 ? studios : ["Unknown Studio"],
    staff,
    synopsis: stripHtml(media.description).slice(0, 700) || undefined,
    trailer:
      media.trailer?.id && media.trailer?.site === "youtube"
        ? {
            id: media.trailer.id,
            site: "youtube",
            thumbnail: media.trailer.thumbnail ?? undefined,
          }
        : null,
    siteUrl: media.siteUrl ?? `https://anilist.co/anime/${media.id}`,
    malUrl: media.idMal ? `https://myanimelist.net/anime/${media.idMal}` : undefined,
  };
}

export async function anilistQuery<T>(
  query: string,
  variables: Record<string, unknown>,
  accessToken?: string
): Promise<T> {
  return anilistQueue.schedule(async () => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const res = await fetchWithRetry(ANILIST_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`AniList API error (${res.status}): ${text.slice(0, 200)}`);
    }

    const json = (await res.json()) as {
      data?: T;
      errors?: { message: string }[];
    };

    if (json.errors?.length) {
      throw new Error(json.errors.map((e) => e.message).join("; "));
    }
    if (!json.data) {
      throw new Error("AniList returned empty data.");
    }
    return json.data;
  });
}

function mapAniListStatus(status: string): ListStatus {
  if (status === "REPEATING") return "WATCHING";
  return normalizeStatus(status);
}

export async function fetchAniListUserList(
  username: string,
  accessToken?: string
): Promise<{
  user: { id: number; name: string; avatar?: string };
  entries: AnimeEntry[];
}> {
  const cleanName = username.trim();
  const cacheKey = `al:list:${cleanName.toLowerCase()}:${accessToken ? "auth" : "pub"}`;
  const cached = getCached<{
    user: { id: number; name: string; avatar?: string };
    entries: AnimeEntry[];
  }>(cacheKey);
  if (cached) return cached;

  const query = `
    query ($userName: String!) {
      User(name: $userName) {
        id
        name
        avatar { large medium }
        favourites {
          anime(perPage: 50) {
            nodes { id idMal }
          }
        }
      }
      MediaListCollection(userName: $userName, type: ANIME, forceSingleCompletedList: true) {
        lists {
          name
          status
          entries {
            id
            status
            score(format: POINT_10_DECIMAL)
            progress
            updatedAt
            notes
            completedAt { year month day }
            media {
              ${MEDIA_FRAGMENT}
            }
          }
        }
      }
    }
  `;

  type ListResp = {
    User: {
      id: number;
      name: string;
      avatar?: { large?: string; medium?: string };
      favourites?: { anime?: { nodes?: { id: number; idMal?: number | null }[] } };
    };
    MediaListCollection: {
      lists: {
        status?: string;
        entries: {
          id: number;
          status: string;
          score: number;
          progress: number;
          updatedAt: number;
          notes?: string | null;
          completedAt?: { year?: number | null; month?: number | null; day?: number | null };
          media: RawAniListMedia;
        }[];
      }[];
    };
  };

  const data = await anilistQuery<ListResp>(query, { userName: cleanName }, accessToken);
  const favIds = new Set(
    (data.User.favourites?.anime?.nodes ?? []).map((n) => n.id)
  );

  const entries: AnimeEntry[] = [];
  const seenAlIds = new Set<number>();

  for (const list of data.MediaListCollection.lists ?? []) {
    for (const item of list.entries ?? []) {
      if (!item.media || seenAlIds.has(item.media.id)) continue;
      seenAlIds.add(item.media.id);
      const metadata = mapAniListMedia(item.media);
      const c = item.completedAt;
      const finishDate =
        c?.year && c?.month && c?.day
          ? `${c.year}-${String(c.month).padStart(2, "0")}-${String(c.day).padStart(2, "0")}`
          : undefined;

      entries.push({
        key: `al:${item.media.id}`,
        anilistId: item.media.id,
        malId: item.media.idMal ?? undefined,
        title: metadata.title,
        status: mapAniListStatus(item.status),
        score: item.score ? Math.round(item.score * 10) / 10 : 0,
        episodesWatched: item.progress ?? 0,
        totalEpisodes: metadata.episodes,
        finishDate,
        updatedAt: item.updatedAt,
        notes: item.notes?.trim() || undefined,
        appealNote: item.notes?.trim()?.slice(0, 60) || undefined,
        isFavorite: favIds.has(item.media.id) || item.score >= 9,
        metadata,
      });
    }
  }

  const result = {
    user: {
      id: data.User.id,
      name: data.User.name,
      avatar: data.User.avatar?.large || data.User.avatar?.medium,
    },
    entries,
  };

  setCached(cacheKey, result, CACHE_TTL_LIST);
  return result;
}

export async function fetchAniListMediaByMalIds(malIds: number[]): Promise<Map<number, AnimeMetadata>> {
  const result = new Map<number, AnimeMetadata>();
  const missing: number[] = [];

  for (const id of Array.from(new Set(malIds.filter(Boolean)))) {
    const cached = getCached<AnimeMetadata>(`al:mal:${id}`);
    if (cached) result.set(id, cached);
    else missing.push(id);
  }

  const chunkSize = 40;
  for (let i = 0; i < missing.length; i += chunkSize) {
    const chunk = missing.slice(i, i + chunkSize);
    const query = `
      query ($ids: [Int]) {
        Page(page: 1, perPage: 50) {
          media(idMal_in: $ids, type: ANIME) {
            ${MEDIA_FRAGMENT}
          }
        }
      }
    `;
    try {
      const data = await anilistQuery<{ Page: { media: RawAniListMedia[] } }>(query, {
        ids: chunk,
      });
      for (const m of data.Page?.media ?? []) {
        const mapped = mapAniListMedia(m);
        if (mapped.malId) {
          result.set(mapped.malId, mapped);
          setCached(`al:mal:${mapped.malId}`, mapped, CACHE_TTL_MEDIA);
        }
        if (mapped.anilistId) {
          setCached(`al:id:${mapped.anilistId}`, mapped, CACHE_TTL_MEDIA);
        }
      }
    } catch {
      // Gracefully continue with partial enrichment
    }
  }

  return result;
}

export async function searchAniListMediaByTitle(title: string): Promise<AnimeMetadata | null> {
  const key = `al:search:${title.trim().toLowerCase()}`;
  const cached = getCached<AnimeMetadata>(key);
  if (cached) return cached;

  const query = `
    query ($search: String!) {
      Media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
        ${MEDIA_FRAGMENT}
      }
    }
  `;

  try {
    const data = await anilistQuery<{ Media: RawAniListMedia }>(query, { search: title });
    if (!data.Media) return null;
    const mapped = mapAniListMedia(data.Media);
    setCached(key, mapped, CACHE_TTL_MEDIA);
    return mapped;
  } catch {
    return null;
  }
}

export async function fetchAniListMediaByIds(alIds: number[]): Promise<Map<number, AnimeMetadata>> {
  const result = new Map<number, AnimeMetadata>();
  const missing: number[] = [];

  for (const id of Array.from(new Set(alIds.filter(Boolean)))) {
    const cached = getCached<AnimeMetadata>(`al:id:${id}`);
    if (cached) result.set(id, cached);
    else missing.push(id);
  }

  const chunkSize = 40;
  for (let i = 0; i < missing.length; i += chunkSize) {
    const chunk = missing.slice(i, i + chunkSize);
    const query = `
      query ($ids: [Int]) {
        Page(page: 1, perPage: 50) {
          media(id_in: $ids, type: ANIME) {
            ${MEDIA_FRAGMENT}
          }
        }
      }
    `;
    try {
      const data = await anilistQuery<{ Page: { media: RawAniListMedia[] } }>(query, {
        ids: chunk,
      });
      for (const m of data.Page?.media ?? []) {
        const mapped = mapAniListMedia(m);
        if (mapped.anilistId) {
          result.set(mapped.anilistId, mapped);
          setCached(`al:id:${mapped.anilistId}`, mapped, CACHE_TTL_MEDIA);
        }
        if (mapped.malId) {
          setCached(`al:mal:${mapped.malId}`, mapped, CACHE_TTL_MEDIA);
        }
      }
    } catch {
      // continue with partial enrichment
    }
  }

  return result;
}

export async function discoverByGenresAndTags(params: {
  genres: string[];
  tags: string[];
  excludeIds: number[];
  excludeGenres?: string[];
  excludeTags?: string[];
  hiddenGemMode?: boolean;
  minScore?: number; // 0-100
  maxScore?: number; // 0-100
  minEpisodes?: number;
  maxEpisodes?: number;
  minYear?: number;
  maxYear?: number;
  format?: string;
  page?: number;
  perPage?: number;
}): Promise<AnimeMetadata[]> {
  const cacheKey = `al:disc:${JSON.stringify({
    g: params.genres.slice(0, 3),
    t: params.tags.slice(0, 3),
    eg: params.excludeGenres?.slice(0, 3),
    et: params.excludeTags?.slice(0, 3),
    hg: params.hiddenGemMode,
    ms: params.minScore,
    xs: params.maxScore,
    me: params.minEpisodes,
    xe: params.maxEpisodes,
    my: params.minYear,
    xy: params.maxYear,
    f: params.format,
    p: params.page ?? 1,
  })}`;
  const cached = getCached<AnimeMetadata[]>(cacheKey);
  if (cached) return cached;

  const query = `
    query (
      $genre_in: [String],
      $tag_in: [String],
      $genre_not_in: [String],
      $tag_not_in: [String],
      $id_not_in: [Int],
      $popularity_lesser: Int,
      $averageScore_greater: Int,
      $averageScore_lesser: Int,
      $episodes_greater: Int,
      $episodes_lesser: Int,
      $startDate_greater: FuzzyDateInt,
      $startDate_lesser: FuzzyDateInt,
      $format: MediaFormat,
      $perPage: Int,
      $page: Int
    ) {
      Page(page: $page, perPage: $perPage) {
        media(
          type: ANIME,
          genre_in: $genre_in,
          tag_in: $tag_in,
          genre_not_in: $genre_not_in,
          tag_not_in: $tag_not_in,
          id_not_in: $id_not_in,
          popularity_lesser: $popularity_lesser,
          averageScore_greater: $averageScore_greater,
          averageScore_lesser: $averageScore_lesser,
          episodes_greater: $episodes_greater,
          episodes_lesser: $episodes_lesser,
          startDate_greater: $startDate_greater,
          startDate_lesser: $startDate_lesser,
          format: $format,
          status_in: [FINISHED, RELEASING],
          sort: [SCORE_DESC, POPULARITY_DESC],
          isAdult: false
        ) {
          ${MEDIA_FRAGMENT}
        }
      }
    }
  `;

  try {
    const variables: Record<string, unknown> = {
      perPage: params.perPage ?? 35,
      page: params.page ?? 1,
    };
    if (params.genres.length > 0) variables.genre_in = params.genres.slice(0, 3);
    if (params.tags.length > 0) variables.tag_in = params.tags.slice(0, 3);
    if (params.excludeGenres?.length) variables.genre_not_in = params.excludeGenres.slice(0, 4);
    if (params.excludeTags?.length) variables.tag_not_in = params.excludeTags.slice(0, 4);
    if (params.excludeIds.length > 0) variables.id_not_in = params.excludeIds.slice(0, 1500);
    if (params.hiddenGemMode) variables.popularity_lesser = 180000;

    // Score bounds — only default to >70 when no explicit score range was requested
    if (params.minScore !== undefined) {
      variables.averageScore_greater = Math.max(0, params.minScore - 1);
    } else if (params.maxScore === undefined) {
      variables.averageScore_greater = 70;
    }
    if (params.maxScore !== undefined) {
      variables.averageScore_lesser = Math.min(100, params.maxScore + 1);
    }

    // Episode bounds (AniList inequalities are strict)
    if (params.minEpisodes !== undefined) {
      variables.episodes_greater = Math.max(0, params.minEpisodes - 1);
    }
    if (params.maxEpisodes !== undefined) {
      variables.episodes_lesser = params.maxEpisodes + 1;
    }

    // Year bounds via FuzzyDateInt (YYYYMMDD)
    if (params.minYear !== undefined) {
      variables.startDate_greater = params.minYear * 10000;
    }
    if (params.maxYear !== undefined) {
      variables.startDate_lesser = params.maxYear * 10000 + 1231;
    }

    if (params.format) variables.format = params.format;

    const data = await anilistQuery<{ Page: { media: RawAniListMedia[] } }>(query, variables);
    const mapped = (data.Page?.media ?? []).map(mapAniListMedia);
    setCached(cacheKey, mapped, CACHE_TTL_MEDIA);
    return mapped;
  } catch {
    return [];
  }
}

export async function discoverByStaffIds(staffIds: number[]): Promise<AnimeMetadata[]> {
  const uniqueIds = Array.from(new Set(staffIds.filter(Boolean))).slice(0, 4);
  if (uniqueIds.length === 0) return [];

  const cacheKey = `al:staff:${uniqueIds.join(",")}`;
  const cached = getCached<AnimeMetadata[]>(cacheKey);
  if (cached) return cached;

  const aliases = uniqueIds
    .map(
      (id, i) => `
      s${i}: Staff(id: ${Number(id)}) {
        staffMedia(type: ANIME, sort: [SCORE_DESC], perPage: 12) {
          edges {
            staffRole
            node {
              ${MEDIA_FRAGMENT}
            }
          }
        }
      }`
    )
    .join("\n");

  const query = `query { ${aliases} }`;

  const results: AnimeMetadata[] = [];
  const seen = new Set<number>();

  try {
    const data = await anilistQuery<
      Record<
        string,
        {
          staffMedia?: {
            edges?: { staffRole?: string; node?: RawAniListMedia | null }[];
          };
        } | null
      >
    >(query, {});

    for (const staffObj of Object.values(data)) {
      for (const edge of staffObj?.staffMedia?.edges ?? []) {
        if (!edge.node || seen.has(edge.node.id)) continue;
        if (edge.node.status === "NOT_YET_RELEASED" || edge.node.status === "CANCELLED") continue;
        if (!KEY_ROLE_PATTERN.test(edge.staffRole ?? "")) continue;
        seen.add(edge.node.id);
        results.push(mapAniListMedia(edge.node));
      }
    }
  } catch {
    // gracefully return partial/empty staff results
  }

  setCached(cacheKey, results, CACHE_TTL_MEDIA);
  return results;
}

export async function discoverRecommendationsFromFavorites(
  anilistIds: number[]
): Promise<AnimeMetadata[]> {
  const ids = Array.from(new Set(anilistIds.filter(Boolean))).slice(0, 5);
  if (ids.length === 0) return [];

  const cacheKey = `al:recs:${ids.join(",")}`;
  const cached = getCached<AnimeMetadata[]>(cacheKey);
  if (cached) return cached;

  const query = `
    query ($ids: [Int]) {
      Page(page: 1, perPage: 10) {
        media(id_in: $ids, type: ANIME) {
          recommendations(sort: [RATING_DESC], perPage: 8) {
            nodes {
              mediaRecommendation {
                ${MEDIA_FRAGMENT}
              }
            }
          }
        }
      }
    }
  `;

  try {
    const data = await anilistQuery<{
      Page: {
        media: {
          recommendations?: {
            nodes?: { mediaRecommendation?: RawAniListMedia | null }[];
          };
        }[];
      };
    }>(query, { ids });

    const results: AnimeMetadata[] = [];
    const seen = new Set<number>();
    for (const m of data.Page?.media ?? []) {
      for (const node of m.recommendations?.nodes ?? []) {
        const rec = node.mediaRecommendation;
        if (!rec || seen.has(rec.id)) continue;
        if (rec.status === "NOT_YET_RELEASED" || rec.status === "CANCELLED") continue;
        seen.add(rec.id);
        results.push(mapAniListMedia(rec));
      }
    }
    setCached(cacheKey, results, CACHE_TTL_MEDIA);
    return results;
  } catch {
    return [];
  }
}

export interface SequelRelationHit {
  prequelMalId?: number;
  prequelAnilistId: number;
  prequelTitle: string;
  sequel: AnimeMetadata;
}

/**
 * Batch-query AniList `relations` for watched/completed anime IDs in ONE GraphQL request
 * to discover aired, non-adult anime sequels (excluding NOT_YET_RELEASED / CANCELLED).
 */
export async function discoverSequelsForWatched(params: {
  malIds?: number[];
  anilistIds?: number[];
}): Promise<SequelRelationHit[]> {
  const malIds = Array.from(new Set((params.malIds ?? []).filter((id) => id > 0))).slice(0, 100);
  const alIds = Array.from(new Set((params.anilistIds ?? []).filter((id) => id > 0))).slice(0, 100);
  if (malIds.length === 0 && alIds.length === 0) return [];

  const useMal = malIds.length >= alIds.length;
  const targetIds = useMal ? malIds : alIds;
  const cacheKey = `al:seq:${useMal ? "m" : "a"}:${targetIds.slice(0, 20).join(",")}:${targetIds.length}`;
  const cached = getCached<SequelRelationHit[]>(cacheKey);
  if (cached) return cached;

  const filterExpr = useMal ? "idMal_in: $ids" : "id_in: $ids";
  const query = `
    query ($ids: [Int]) {
      Page(page: 1, perPage: 50) {
        media(${filterExpr}, type: ANIME) {
          id
          idMal
          title { romaji english }
          relations {
            edges {
              relationType(version: 2)
              node {
                ${MEDIA_FRAGMENT}
                type
                isAdult
              }
            }
          }
        }
      }
    }
  `;

  type SequelResp = {
    Page: {
      media: {
        id: number;
        idMal?: number | null;
        title: { romaji?: string | null; english?: string | null };
        relations?: {
          edges?: {
            relationType?: string | null;
            node?: (RawAniListMedia & { type?: string | null; isAdult?: boolean | null }) | null;
          }[];
        } | null;
      }[];
    };
  };

  try {
    const chunks: number[][] = [];
    for (let i = 0; i < targetIds.length; i += 50) {
      chunks.push(targetIds.slice(i, i + 50));
    }
    const responses = await Promise.all(
      chunks.map((chunk) => anilistQuery<SequelResp>(query, { ids: chunk }))
    );

    const hits: SequelRelationHit[] = [];
    const seenSequelIds = new Set<number>();

    for (const data of responses) {
      for (const parent of data.Page?.media ?? []) {
        const prequelTitle = parent.title.english || parent.title.romaji || "Previous Season";
        for (const edge of parent.relations?.edges ?? []) {
          if (edge.relationType !== "SEQUEL") continue;
          const node = edge.node;
          if (!node || node.type !== "ANIME" || node.isAdult) continue;
          if (node.status === "NOT_YET_RELEASED" || node.status === "CANCELLED") continue;
          if (seenSequelIds.has(node.id)) continue;
          seenSequelIds.add(node.id);
          hits.push({
            prequelMalId: parent.idMal ?? undefined,
            prequelAnilistId: parent.id,
            prequelTitle,
            sequel: mapAniListMedia(node),
          });
        }
      }
    }

    setCached(cacheKey, hits, CACHE_TTL_MEDIA);
    return hits;
  } catch {
    return [];
  }
}
