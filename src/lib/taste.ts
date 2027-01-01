import { normalizeTitle } from "./normalize";
import type {
  AnimeEntry,
  AnimeMetadata,
  CandidateAnime,
  TasteProfile,
  TasteSettings,
  WeightedSignal,
} from "./types";

const NOISY_META_TAGS = new Set([
  "heterosexual",
  "male protagonist",
  "female protagonist",
  "primarily male cast",
  "primarily female cast",
  "primarily teen cast",
  "primarily child cast",
  "primarily adult cast",
  "mostly male cast",
  "mostly female cast",
  "cast",
  "foreign",
  "language barrier",
  "body image",
]);

function addSignal(
  map: Map<string, { weight: number; count: number; sources: Set<string> }>,
  name: string,
  deltaWeight: number,
  sourceTitle: string
) {
  const clean = name.trim();
  if (!clean || clean === "Unknown Studio") return;
  if (NOISY_META_TAGS.has(clean.toLowerCase())) return;
  const existing = map.get(clean) ?? { weight: 0, count: 0, sources: new Set<string>() };
  existing.weight += deltaWeight;
  existing.count += 1;
  if (existing.sources.size < 4) existing.sources.add(sourceTitle);
  map.set(clean, existing);
}

function finalizeSignals(
  map: Map<string, { weight: number; count: number; sources: Set<string> }>,
  limit = 12
): WeightedSignal[] {
  return Array.from(map.entries())
    .map(([name, info]) => ({
      name,
      weight: Math.round(info.weight * 100) / 100,
      count: info.count,
      sourceTitles: Array.from(info.sources),
    }))
    .sort((a, b) => b.weight - a.weight || b.count - a.count)
    .slice(0, limit);
}

/**
 * Stage 1: Extract a structured taste profile from synced/imported anime entries.
 */
export function buildTasteProfile(
  entries: AnimeEntry[],
  recentMoodWeight = 0.65,
  minPositiveScore = 6
): TasteProfile {
  const favorites: AnimeEntry[] = [];
  const dislikes: AnimeEntry[] = [];
  const ptwPool: AnimeEntry[] = [];
  const watching: AnimeEntry[] = [];
  const onHold: AnimeEntry[] = [];

  const excludedMalIds = new Set<number>();
  const excludedAnilistIds = new Set<number>();
  const excludedNormalizedTitles = new Set<string>();

  for (const entry of entries) {
    if (entry.malId) excludedMalIds.add(entry.malId);
    if (entry.anilistId) excludedAnilistIds.add(entry.anilistId);
    if (entry.title) excludedNormalizedTitles.add(normalizeTitle(entry.title));
    if (entry.metadata?.titleEnglish) {
      excludedNormalizedTitles.add(normalizeTitle(entry.metadata.titleEnglish));
    }
    if (entry.metadata?.titleNative) {
      excludedNormalizedTitles.add(normalizeTitle(entry.metadata.titleNative));
    }

    if (entry.status === "PLAN_TO_WATCH") ptwPool.push(entry);
    else if (entry.status === "WATCHING") watching.push(entry);
    else if (entry.status === "ON_HOLD") onHold.push(entry);

    if (entry.score >= minPositiveScore || entry.isFavorite) {
      favorites.push(entry);
    } else if (entry.status === "DROPPED" || (entry.score > 0 && entry.score <= 5)) {
      dislikes.push(entry);
    }
  }

  favorites.sort((a, b) => (b.score || 0) - (a.score || 0));

  const recentWatches = [...entries]
    .filter((e) => e.status === "COMPLETED" || e.status === "WATCHING")
    .sort((a, b) => {
      const timeA = a.updatedAt ?? (a.finishDate ? Date.parse(a.finishDate) / 1000 : 0);
      const timeB = b.updatedAt ?? (b.finishDate ? Date.parse(b.finishDate) / 1000 : 0);
      return timeB - timeA;
    })
    .slice(0, 10);

  const recentKeys = new Set(recentWatches.slice(0, 6).map((e) => e.key));

  const studioMap = new Map<string, { weight: number; count: number; sources: Set<string> }>();
  const directorMap = new Map<string, { weight: number; count: number; sources: Set<string> }>();
  const composerMap = new Map<string, { weight: number; count: number; sources: Set<string> }>();
  const creatorMap = new Map<string, { weight: number; count: number; sources: Set<string> }>();
  const genreMap = new Map<string, { weight: number; count: number; sources: Set<string> }>();
  const tagMap = new Map<string, { weight: number; count: number; sources: Set<string> }>();
  const avoidTagMap = new Map<string, { weight: number; count: number; sources: Set<string> }>();
  const avoidGenreMap = new Map<string, { weight: number; count: number; sources: Set<string> }>();

  const positiveEntries = favorites.length > 0 ? favorites : entries.filter((e) => e.status === "COMPLETED");

  for (const entry of positiveEntries) {
    const baseWeight =
      entry.score >= 10
        ? 2.2
        : entry.score >= 9
        ? 1.8
        : entry.score >= 8
        ? 1.35
        : entry.score >= 7
        ? 0.95
        : entry.score >= 6
        ? 0.6
        : 0.5;
    const favBoost = entry.isFavorite ? 0.5 : 0;
    const recencyBoost = recentKeys.has(entry.key) ? recentMoodWeight * 0.85 : 0;
    const w = baseWeight + favBoost + recencyBoost;

    const meta = entry.metadata;
    if (!meta) continue;

    for (const studio of meta.studios ?? []) {
      addSignal(studioMap, studio, w, entry.title);
    }
    for (const g of meta.genres ?? []) {
      addSignal(genreMap, g, w, entry.title);
    }
    for (const t of meta.tags ?? []) {
      const rankScale = t.rank ? Math.max(0.4, t.rank / 100) : 0.7;
      addSignal(tagMap, t.name, w * rankScale, entry.title);
    }
    for (const s of meta.staff ?? []) {
      if (/director/i.test(s.role) && !/art|sound|animation|photography/i.test(s.role)) {
        addSignal(directorMap, s.name, w * 1.4, entry.title);
      } else if (/series composition|script|screenplay/i.test(s.role)) {
        addSignal(composerMap, s.name, w * 1.25, entry.title);
      } else if (/original creator/i.test(s.role)) {
        addSignal(creatorMap, s.name, w * 1.15, entry.title);
      }
    }
  }

  for (const entry of dislikes) {
    const w = entry.status === "DROPPED" ? 1.4 : entry.score <= 3 ? 1.5 : 1.0;
    const meta = entry.metadata;
    if (!meta) continue;
    for (const g of meta.genres ?? []) {
      addSignal(avoidGenreMap, g, w, entry.title);
    }
    for (const t of meta.tags ?? []) {
      addSignal(avoidTagMap, t.name, w * ((t.rank ?? 65) / 100), entry.title);
    }
  }

  const scoredFavs = favorites.filter((f) => f.score > 0);
  const averageFavoriteScore =
    scoredFavs.length > 0
      ? Math.round((scoredFavs.reduce((sum, f) => sum + f.score, 0) / scoredFavs.length) * 10) / 10
      : 0;

  return {
    favorites,
    recentWatches,
    dislikes,
    ptwPool,
    watching,
    onHold,
    allEntries: entries,
    topStudios: finalizeSignals(studioMap, 10),
    topDirectors: finalizeSignals(directorMap, 10),
    topComposers: finalizeSignals(composerMap, 10),
    topCreators: finalizeSignals(creatorMap, 10),
    topGenres: finalizeSignals(genreMap, 10),
    topTags: finalizeSignals(tagMap, 16),
    avoidTags: finalizeSignals(avoidTagMap, 12),
    avoidGenres: finalizeSignals(avoidGenreMap, 8),
    excludedMalIds: Array.from(excludedMalIds),
    excludedAnilistIds: Array.from(excludedAnilistIds),
    excludedNormalizedTitles: Array.from(excludedNormalizedTitles),
    averageFavoriteScore,
  };
}

/**
 * Determine whether an anime is too mainstream when Hidden Gem Mode is enabled.
 */
export function isMainstreamPopular(meta: AnimeMetadata): boolean {
  if (meta.popularityRank && meta.popularityRank <= 150) return true;
  if (meta.popularity && meta.popularity >= 220000) return true;
  return false;
}

/**
 * Check whether an anime matches any custom hard exclusion keyword.
 */
export function matchesHardExclusion(meta: AnimeMetadata, exclusions: string[]): boolean {
  if (!exclusions || exclusions.length === 0) return false;
  const haystack = [
    meta.title,
    meta.titleEnglish ?? "",
    meta.synopsis ?? "",
    ...(meta.genres ?? []),
    ...(meta.tags ?? []).map((t) => t.name),
  ]
    .join(" ")
    .toLowerCase();

  for (const rawRule of exclusions) {
    const rule = rawRule
      .toLowerCase()
      .replace(/^(no|avoid|exclude|without)\s+/i, "")
      .replace(/^(dense|excessive|heavy)\s+/i, "")
      .trim();
    if (!rule || rule.length < 3) continue;
    if (haystack.includes(rule)) return true;
  }
  return false;
}

/**
 * Stage 2: Score a candidate deterministically against the user's TasteProfile.
 */
export function scoreCandidate(
  meta: AnimeMetadata,
  source: "PTW" | "NEW_DISCOVERY" | "SEQUEL",
  profile: TasteProfile,
  settings: TasteSettings,
  userNotes?: string
): CandidateAnime {
  let score = 48; // calm neutral baseline
  const sharedSignals: string[] = [];
  const matchedFavorites = new Set<string>();
  let staffBadge: string | undefined;

  const staffMultiplier = settings.staffStudioWeighting ? 1.55 : 0.7;

  const directorLookup = new Map(profile.topDirectors.map((s) => [s.name.toLowerCase(), s]));
  const composerLookup = new Map(profile.topComposers.map((s) => [s.name.toLowerCase(), s]));
  const creatorLookup = new Map(profile.topCreators.map((s) => [s.name.toLowerCase(), s]));
  const studioLookup = new Map(profile.topStudios.map((s) => [s.name.toLowerCase(), s]));
  const genreLookup = new Map(profile.topGenres.map((s) => [s.name.toLowerCase(), s]));
  const tagLookup = new Map(profile.topTags.map((s) => [s.name.toLowerCase(), s]));
  const avoidTagLookup = new Map(profile.avoidTags.map((s) => [s.name.toLowerCase(), s]));
  const avoidGenreLookup = new Map(profile.avoidGenres.map((s) => [s.name.toLowerCase(), s]));

  // Staff overlaps
  for (const person of meta.staff ?? []) {
    const lower = person.name.toLowerCase();
    if (directorLookup.has(lower) && /director/i.test(person.role)) {
      const sig = directorLookup.get(lower)!;
      score += 18 * staffMultiplier;
      const fav = sig.sourceTitles[0];
      if (!staffBadge && fav) staffBadge = `Same Director as ${fav}`;
      sharedSignals.push(`Director: ${person.name}`);
      sig.sourceTitles.forEach((t) => matchedFavorites.add(t));
    } else if (composerLookup.has(lower) && /composition|script|screenplay/i.test(person.role)) {
      const sig = composerLookup.get(lower)!;
      score += 14 * staffMultiplier;
      const fav = sig.sourceTitles[0];
      if (!staffBadge && fav) staffBadge = `Same Writer as ${fav}`;
      sharedSignals.push(`Writer: ${person.name}`);
      sig.sourceTitles.forEach((t) => matchedFavorites.add(t));
    } else if (creatorLookup.has(lower) && /original creator/i.test(person.role)) {
      const sig = creatorLookup.get(lower)!;
      score += 13 * staffMultiplier;
      const fav = sig.sourceTitles[0];
      if (!staffBadge && fav) staffBadge = `Same Creator as ${fav}`;
      sharedSignals.push(`Creator: ${person.name}`);
      sig.sourceTitles.forEach((t) => matchedFavorites.add(t));
    }
  }

  // Studio overlaps
  for (const studio of meta.studios ?? []) {
    const sig = studioLookup.get(studio.toLowerCase());
    if (sig) {
      score += 9 * staffMultiplier;
      if (!staffBadge && sig.sourceTitles[0]) {
        staffBadge = `Studio ${studio} (${sig.sourceTitles[0]})`;
      }
      sharedSignals.push(`Studio: ${studio}`);
      sig.sourceTitles.forEach((t) => matchedFavorites.add(t));
    }
  }

  // Genre overlaps
  let genreHits = 0;
  for (const g of meta.genres ?? []) {
    const sig = genreLookup.get(g.toLowerCase());
    if (sig && genreHits < 3) {
      score += Math.min(7, 3 + sig.count * 1.1);
      sharedSignals.push(g);
      sig.sourceTitles.forEach((t) => matchedFavorites.add(t));
      genreHits++;
    }
    const avoid = avoidGenreLookup.get(g.toLowerCase());
    if (avoid && !sig) {
      score -= 6;
    }
  }

  // Community tag overlaps
  let tagHits = 0;
  for (const t of meta.tags ?? []) {
    const sig = tagLookup.get(t.name.toLowerCase());
    if (sig && tagHits < 4) {
      score += Math.min(6.5, 2.5 + sig.weight * 0.6);
      sharedSignals.push(t.name);
      sig.sourceTitles.forEach((s) => matchedFavorites.add(s));
      tagHits++;
    }
    const avoid = avoidTagLookup.get(t.name.toLowerCase());
    if (avoid && !sig) {
      score -= 5;
    }
  }

  // Gentle quality tie-breaker
  if (meta.averageScore) {
    score += Math.max(0, (meta.averageScore - 68) * 0.35);
  }

  // Hidden gem bonus
  if (settings.hiddenGemMode && !isMainstreamPopular(meta)) {
    score += 6;
  }

  // Vibe / episode length bonus
  if (settings.maxEpisodes && meta.episodes && meta.episodes <= settings.maxEpisodes) {
    score += 5;
  }
  if (settings.vibePrompt) {
    const keywords = settings.vibePrompt
      .toLowerCase()
      .split(/[\s,.;]+/)
      .filter((w) => w.length >= 4);
    const haystack = `${meta.synopsis ?? ""} ${meta.genres.join(" ")} ${meta.tags.map((t) => t.name).join(" ")}`.toLowerCase();
    for (const kw of keywords) {
      if (haystack.includes(kw)) score += 3.5;
    }
  }

  // Apply gentle diminishing returns above 82 so top picks stay differentiated (e.g., 85-97%)
  const compressed =
    score <= 82 ? score : 82 + 15 * (1 - Math.exp(-(score - 82) / 36));
  const finalScore = Math.max(54, Math.min(97, Math.round(compressed)));

  return {
    ...meta,
    source,
    deterministicScore: finalScore,
    staffBadge,
    sharedSignals: Array.from(new Set(sharedSignals)).slice(0, 6),
    userNotes,
    matchedFavorites: Array.from(matchedFavorites).slice(0, 3),
  };
}
