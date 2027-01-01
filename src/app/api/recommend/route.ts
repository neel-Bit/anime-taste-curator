import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  discoverByGenresAndTags,
  discoverByStaffIds,
  discoverRecommendationsFromFavorites,
  discoverSequelsForWatched,
  fetchAniListMediaByIds,
  fetchAniListMediaByMalIds,
  findCandidatePrequels,
  searchAniListMediaByTitle,
} from "@/lib/anilist";
import { fetchJikanRecommendations } from "@/lib/jikan";
import { normalizeTitle } from "@/lib/normalize";
import { SAMPLE_DISCOVERY_CATALOG } from "@/lib/sample-profile";
import { validateOpenAiBaseUrl } from "@/lib/security";
import {
  buildTasteProfile,
  isMainstreamPopular,
  matchesHardExclusion,
  scoreCandidate,
} from "@/lib/taste";
import { matchesVibeConstraints, parseVibePrompt } from "@/lib/vibe-parser";
import type {
  AnimeEntry,
  AnimeMetadata,
  CandidateAnime,
  RecommendationItem,
  RecommendationResponse,
  TasteProfile,
  TasteSettings,
} from "@/lib/types";

export const maxDuration = 60;

const BodySchema = z.object({
  entries: z.array(z.any()).min(1).max(4000),
  customPtwEntries: z.array(z.any()).max(300).optional(),
  customPtwOnly: z.boolean().optional().default(false),
  settings: z.object({
    hiddenGemMode: z.boolean().default(false),
    staffStudioWeighting: z.boolean().default(true),
    recentMoodWeight: z.number().min(0).max(1).default(0.65),
    minPositiveScore: z.number().min(1).max(10).default(6),
    exclusions: z.array(z.string()).default([]),
    maxEpisodes: z.number().nullable().optional(),
    vibePrompt: z.string().optional(),
  }),
  provider: z
    .object({
      mode: z.enum(["gemini", "openai"]).default("gemini"),
      geminiApiKey: z.string().optional(),
      geminiModel: z.string().optional(),
      openaiBaseUrl: z.string().optional(),
      openaiApiKey: z.string().optional(),
      openaiModel: z.string().optional(),
    })
    .optional(),
});

const LLM_JSON_SCHEMA = {
  type: "object",
  properties: {
    curationSummary: {
      type: "string",
      description: "2 concise sentences summarizing the user's taste profile and current curation lens.",
    },
    ptwPicks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          candidateId: { type: "string" },
          matchScore: { type: "integer" },
          staffBadge: { type: "string" },
          whyItFits: { type: "string" },
          potentialCaveat: { type: "string" },
        },
        required: ["candidateId", "matchScore", "whyItFits", "potentialCaveat"],
      },
    },
    discoveries: {
      type: "array",
      items: {
        type: "object",
        properties: {
          candidateId: { type: "string" },
          matchScore: { type: "integer" },
          staffBadge: { type: "string" },
          whyItFits: { type: "string" },
          potentialCaveat: { type: "string" },
        },
        required: ["candidateId", "matchScore", "whyItFits", "potentialCaveat"],
      },
    },
  },
  required: ["curationSummary", "ptwPicks", "discoveries"],
};

interface LlmPick {
  candidateId: string;
  matchScore: number;
  staffBadge?: string;
  whyItFits: string;
  potentialCaveat: string;
}

interface LlmOutput {
  curationSummary: string;
  ptwPicks: LlmPick[];
  discoveries: LlmPick[];
}

function candidateId(c: CandidateAnime): string {
  return c.anilistId ? `al:${c.anilistId}` : c.malId ? `mal:${c.malId}` : `t:${normalizeTitle(c.title)}`;
}

function isNotYetAired(meta: AnimeMetadata): boolean {
  const status = (meta.status ?? "").toUpperCase().replace(/[\s_-]+/g, "_");
  if (
    status === "NOT_YET_RELEASED" ||
    status === "NOT_YET_AIRED" ||
    status === "CANCELLED"
  ) {
    return true;
  }
  const currentYear = new Date().getUTCFullYear();
  if (!status && meta.seasonYear && meta.seasonYear > currentYear) {
    return true;
  }
  return false;
}

function formatCandidateForPrompt(c: CandidateAnime) {
  return {
    id: candidateId(c),
    title: c.title,
    year: c.seasonYear,
    episodes: c.episodes,
    format: c.format,
    studio: c.studios.slice(0, 2).join(", "),
    staff: c.staff.slice(0, 4).map((s) => `${s.name} (${s.role})`),
    genres: c.genres,
    tags: c.tags.slice(0, 6).map((t) => t.name),
    popularityRank: c.popularityRank,
    averageScore: c.averageScore,
    deterministicAffinity: c.deterministicScore,
    sharedSignals: c.sharedSignals,
    suggestedStaffBadge: c.staffBadge,
    userNotes: c.userNotes,
    synopsis: c.synopsis?.slice(0, 260),
  };
}

function buildPrompt(
  profile: TasteProfile,
  settings: TasteSettings,
  ptwCandidates: CandidateAnime[],
  discoveryCandidates: CandidateAnime[],
  activeFilters: string[]
): string {
  const favoritesSummary = profile.favorites.slice(0, 14).map((f) => ({
    title: f.title,
    score: f.score,
    appealNote: f.appealNote || f.notes || (f.tags ?? []).slice(0, 3).join(", "),
    studios: f.metadata?.studios?.slice(0, 2) ?? [],
    directors: (f.metadata?.staff ?? []).filter((s) => /director/i.test(s.role)).map((s) => s.name),
  }));

  const recentSummary = profile.recentWatches.slice(0, 6).map((r) => ({
    title: r.title,
    status: r.status,
    score: r.score || undefined,
    appealNote: r.appealNote,
  }));

  const dislikeSummary = profile.dislikes.slice(0, 10).map((d) => ({
    title: d.title,
    status: d.status,
    score: d.score || undefined,
    notes: d.notes || (d.tags ?? []).join(", "),
    genres: d.metadata?.genres ?? [],
  }));

  return `You are Kura, an insightful, discerning anime curator who avoids generic mainstream defaults and writes crisp, thoughtful editorial copy.

USER TASTE PROFILE:
- Liked titles (score >= ${settings.minPositiveScore}/10 or starred): ${JSON.stringify(favoritesSummary)}
- Recently Watched (current mood): ${JSON.stringify(recentSummary)}
- Dropped / Low-Rated Patterns (negative signals): ${JSON.stringify(dislikeSummary)}
- Top Recurring Studios: ${profile.topStudios.slice(0, 6).map((s) => s.name).join(", ") || "N/A"}
- Top Recurring Directors/Writers: ${[...profile.topDirectors, ...profile.topComposers].slice(0, 6).map((s) => s.name).join(", ") || "N/A"}
- Top Affinity Tags: ${profile.topTags.slice(0, 10).map((t) => t.name).join(", ") || "N/A"}
- Patterns to Watch Out For / Avoid: ${profile.avoidTags.slice(0, 8).map((t) => t.name).join(", ") || "N/A"}

USER CURATION TUNING:
- Hidden Gem Mode: ${settings.hiddenGemMode ? "ON (prefer lesser-known gems outside top 150)" : "OFF"}
- Staff & Studio Weighting: ${settings.staffStudioWeighting ? "ON" : "BALANCED"}
- Hard Exclusions: ${settings.exclusions.length ? settings.exclusions.join(", ") : "None"}
- Active Refine Constraints: ${activeFilters.length ? activeFilters.join(", ") : "None"}
- Refine Vibe Prompt: ${settings.vibePrompt ? `"${settings.vibePrompt}"` : "None"}

CANDIDATE POOL A — FROM USER'S PLAN-TO-WATCH (pick up to 6 best matches):
${JSON.stringify(ptwCandidates.map(formatCandidateForPrompt))}

CANDIDATE POOL B — NEW DISCOVERIES (NOT on user's list; pick up to 6 best fresh recommendations):
${JSON.stringify(discoveryCandidates.map(formatCandidateForPrompt))}

STRICT INSTRUCTIONS:
1. Only pick IDs that exist verbatim in Candidate Pool A (for ptwPicks) and Candidate Pool B (for discoveries). Never invent titles or IDs.
2. For EVERY pick:
   - "matchScore": calibrated integer 68-98 reflecting true fit.
   - "staffBadge": concise badge if there is a real staff/studio link (e.g. "Same Director as Monster"), otherwise "".
   - "whyItFits": 2 specific sentences linking narrative, pacing, directing, or writing style directly to named favorites and recent watches.
   - "potentialCaveat": 1 honest, specific sentence warning why the user might bounce off it based on their dropped/low-rated patterns or pacing risks.
3. Return strictly valid JSON matching the requested schema.`;
}

function buildFallbackCopy(
  candidate: CandidateAnime,
  profile: TasteProfile,
  activeFilters: string[]
): Pick<RecommendationItem, "whyItFits" | "potentialCaveat" | "staffBadge"> {
  const favRef =
    candidate.matchedFavorites[0] ??
    profile.favorites[0]?.title ??
    "your top-rated series";
  const favNote = profile.favorites.find((f) => f.title === favRef)?.appealNote;
  const secondFav = candidate.matchedFavorites[1] ?? profile.favorites[1]?.title;
  const shared = candidate.sharedSignals.slice(0, 3).join(", ");
  const avoidSample = profile.dislikes[0]?.title;
  const avoidTag = profile.avoidTags[0]?.name;

  const whyParts: string[] = [];
  if (candidate.staffBadge) {
    whyParts.push(
      `Direct creative lineage (${candidate.staffBadge}), echoing the tone and craft you rewarded in ${favRef}${favNote ? ` (${favNote})` : ""}.`
    );
  } else if (shared) {
    whyParts.push(
      `Strong overlap across ${shared}, matching the sensibility behind ${favRef}${secondFav ? ` and ${secondFav}` : ""}.`
    );
  } else if (activeFilters.length > 0) {
    whyParts.push(
      `Matches your refined filters (${activeFilters.slice(0, 3).join(" · ")}) while staying close to your overall watch history.`
    );
  } else {
    whyParts.push(
      `Aligns with your affinity profile anchored by ${favRef}${favNote ? ` — especially "${favNote}"` : ""}.`
    );
  }

  if (candidate.format === "MOVIE" || candidate.episodes === 1) {
    whyParts.push(
      `As a standalone feature-length story, it delivers a complete, tightly paced arc in a single sitting.`
    );
  } else if (candidate.episodes && candidate.episodes <= 13) {
    const scoreText = candidate.averageScore ? ` (${(candidate.averageScore / 10).toFixed(1)}/10 avg)` : "";
    whyParts.push(
      `At ${candidate.episodes} focused ${candidate.episodes === 1 ? "episode" : "episodes"}${scoreText}, it delivers a tight arc without filler.`
    );
  } else if (candidate.averageScore && candidate.averageScore >= 75) {
    whyParts.push(
      `Holds a ${(candidate.averageScore / 10).toFixed(1)}/10 community rating with disciplined pacing and character work.`
    );
  } else if (candidate.averageScore) {
    whyParts.push(
      `Sits at a ${(candidate.averageScore / 10).toFixed(1)}/10 community rating from ${candidate.studios[0] || "its production team"}.`
    );
  } else {
    whyParts.push(
      `Offers a distinct atmosphere from ${candidate.studios[0] || "its production team"} that complements your recent viewing mood.`
    );
  }

  let potentialCaveat: string;
  if (candidate.averageScore && candidate.averageScore < 68) {
    potentialCaveat = `Lower community consensus (${(candidate.averageScore / 10).toFixed(1)}/10) — expect rougher edges or divisive pacing compared to your top picks.`;
  } else if (avoidSample && avoidTag && candidate.tags.some((t) => t.name === avoidTag)) {
    potentialCaveat = `Shares the "${avoidTag}" element present in ${avoidSample}, so gauge whether its execution feels grounded enough for you.`;
  } else if (candidate.episodes && candidate.episodes >= 30) {
    potentialCaveat = `At ${candidate.episodes} episodes, it asks for a longer slow-burn commitment than a single-cour show.`;
  } else if (candidate.averageScore && candidate.averageScore < 76) {
    potentialCaveat = `Its more niche pacing and style divide casual viewers compared to widely acclaimed mainstream picks.`;
  } else if (avoidSample) {
    potentialCaveat = `If its opening two episodes lean heavier into exposition or slower setup, it may test patience similar to titles you sidelined like ${avoidSample}.`;
  } else {
    potentialCaveat = `Opening episodes take time to establish tone and cast dynamics before the core tension locks in.`;
  }

  return {
    whyItFits: whyParts.join(" "),
    potentialCaveat,
    staffBadge: candidate.staffBadge,
  };
}

function materializeItem(
  c: CandidateAnime,
  profile: TasteProfile,
  activeFilters: string[],
  llmPick?: LlmPick
): RecommendationItem {
  const fallback = buildFallbackCopy(c, profile, activeFilters);
  const rawMatch = llmPick?.matchScore ?? c.deterministicScore;
  const matchScore = Math.max(60, Math.min(99, Math.round(rawMatch)));

  return {
    id: candidateId(c),
    source: c.source,
    anilistId: c.anilistId,
    malId: c.malId,
    title: c.title,
    titleEnglish: c.titleEnglish,
    coverImage: c.coverImage,
    bannerImage: c.bannerImage,
    year: c.seasonYear,
    episodes: c.episodes,
    format: c.format,
    studio: c.studios[0] ?? "Unknown Studio",
    staffBadge: llmPick?.staffBadge?.trim() || fallback.staffBadge || undefined,
    matchScore,
    popularityRank: c.popularityRank,
    averageScore: c.averageScore,
    genres: c.genres,
    tags: c.tags.slice(0, 6).map((t) => t.name),
    whyItFits: llmPick?.whyItFits?.trim() || fallback.whyItFits,
    potentialCaveat: llmPick?.potentialCaveat?.trim() || fallback.potentialCaveat,
    staff: c.staff.slice(0, 5),
    synopsis: c.synopsis,
    trailer: c.trailer ?? null,
    siteUrl: c.siteUrl,
    malUrl: c.malUrl,
    sharedSignals: c.sharedSignals,
    deterministicScore: c.deterministicScore,
  };
}

async function runGeminiCuration(
  apiKey: string,
  model: string,
  prompt: string
): Promise<LlmOutput> {
  const ai = new GoogleGenAI({ apiKey });
  const interaction = await ai.interactions.create({
    model,
    input: prompt,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: LLM_JSON_SCHEMA,
    },
  });

  const text = interaction.output_text;
  if (!text) throw new Error("Gemini returned an empty response.");
  const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(cleaned) as LlmOutput;
}

async function runOpenAiCompatibleCuration(
  baseUrl: string,
  apiKey: string,
  model: string,
  prompt: string
): Promise<LlmOutput> {
  const safeBase = validateOpenAiBaseUrl(baseUrl);
  const res = await fetch(`${safeBase}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are Kura, a discerning anime curator. Return ONLY strict valid JSON with keys: curationSummary (string), ptwPicks (array of {candidateId, matchScore, staffBadge, whyItFits, potentialCaveat}), discoveries (array with same fields).",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI-compatible endpoint error (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI-compatible endpoint returned empty content.");
  const cleaned = content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(cleaned) as LlmOutput;
}

async function enrichEntryList(list: AnimeEntry[], maxTitleSearches = 20): Promise<void> {
  const missing = list.filter((e) => !e.metadata && !e.isExplicit);
  if (missing.length === 0) return;

  const alIds = missing.map((e) => e.anilistId).filter((id): id is number => Boolean(id));
  const alMap = alIds.length ? await fetchAniListMediaByIds(alIds) : new Map<number, AnimeMetadata>();

  for (const entry of missing) {
    if (entry.anilistId && alMap.has(entry.anilistId)) {
      entry.metadata = alMap.get(entry.anilistId)!;
      if (!entry.malId && entry.metadata.malId) entry.malId = entry.metadata.malId;
    }
  }

  const malIds = missing
    .filter((e) => !e.metadata)
    .map((e) => e.malId)
    .filter((id): id is number => Boolean(id));
  const malMap = malIds.length ? await fetchAniListMediaByMalIds(malIds) : new Map<number, AnimeMetadata>();

  for (const entry of missing) {
    if (!entry.metadata && entry.malId && malMap.has(entry.malId)) {
      entry.metadata = malMap.get(entry.malId)!;
      entry.anilistId = entry.metadata.anilistId;
    }
  }

  const needSearch = missing.filter((e) => !e.metadata).slice(0, maxTitleSearches);
  for (const entry of needSearch) {
    const found = await searchAniListMediaByTitle(entry.title);
    if (found) {
      entry.metadata = found;
      entry.anilistId = found.anilistId;
      if (!entry.malId && found.malId) entry.malId = found.malId;
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid curation request.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const entries = parsed.data.entries as AnimeEntry[];
    const customPtwEntries = (parsed.data.customPtwEntries ?? []) as AnimeEntry[];
    const customPtwOnly = Boolean(parsed.data.customPtwOnly && customPtwEntries.length > 0);
    const settings: TasteSettings = parsed.data.settings;
    const provider = parsed.data.provider;

    // Parse Refine prompt + dropdown into structured constraints!
    const vibe = parseVibePrompt(settings.vibePrompt, settings.maxEpisodes);
    const effectiveHiddenGem = settings.hiddenGemMode || Boolean(vibe.hiddenGemHint);

    // Build initial taste profile (including 6+/10 anime by default!)
    let profile = buildTasteProfile(entries, settings.recentMoodWeight, settings.minPositiveScore);

    // Build strict exclusion sets across ALL statuses of the user's watched history
    const excludedMal = new Set(profile.excludedMalIds);
    const excludedAl = new Set(profile.excludedAnilistIds);
    const excludedTitles = new Set(profile.excludedNormalizedTitles);

    // Enrich missing metadata on key non-explicit favorites & PTW entries (fast cap)
    const unenrichedPtw = profile.ptwPool.filter((e) => !e.metadata && !e.isExplicit).slice(0, 20);
    const unenrichedFavs = profile.favorites.filter((e) => !e.metadata && !e.isExplicit).slice(0, 10);
    const toEnrich = [...unenrichedFavs, ...unenrichedPtw];
    if (toEnrich.length > 0) {
      await enrichEntryList(toEnrich, 4);
      profile = buildTasteProfile(entries, settings.recentMoodWeight, settings.minPositiveScore);
      profile.excludedMalIds.forEach((id) => excludedMal.add(id));
      profile.excludedAnilistIds.forEach((id) => excludedAl.add(id));
      profile.excludedNormalizedTitles.forEach((t) => excludedTitles.add(t));
    }

    if (customPtwEntries.length > 0) {
      await enrichEntryList(customPtwEntries, 30);
    }

    // ---- MODE A: Candidates from PTW (Custom PTW list takes priority when supplied) ----
    let filteredOutAsPopular = 0;
    const ptwSourceEntries = customPtwOnly
      ? customPtwEntries
      : [...customPtwEntries, ...profile.ptwPool];

    // Deduplicate PTW pool by MAL/AniList ID or normalized title
    const seenPtwKeys = new Set<string>();
    const dedupedPtw = ptwSourceEntries.filter((e) => {
      const k = e.anilistId
        ? `al:${e.anilistId}`
        : e.malId
        ? `mal:${e.malId}`
        : `t:${normalizeTitle(e.title)}`;
      if (seenPtwKeys.has(k)) return false;
      seenPtwKeys.add(k);
      return true;
    });

    const rawPtwCandidates: CandidateAnime[] = dedupedPtw
      .filter((entry) => entry.metadata)
      .filter((entry) => {
        const meta = entry.metadata!;
        if (isNotYetAired(meta)) return false;
        if (matchesHardExclusion(meta, settings.exclusions)) return false;
        if (effectiveHiddenGem && isMainstreamPopular(meta) && !customPtwOnly) {
          filteredOutAsPopular++;
          return false;
        }
        // Apply Refine constraints strictly (unless customPtwOnly with no vibe prompt)
        if (vibe.hasStrictConstraint && !matchesVibeConstraints(meta, vibe).strictPass) {
          return false;
        }
        return true;
      })
      .map((entry) =>
        scoreCandidate(
          entry.metadata!,
          "PTW",
          profile,
          settings,
          entry.appealNote || entry.notes
        )
      )
      .sort((a, b) => b.deterministicScore - a.deterministicScore);

    // Build watched/dropped/on-hold exclusion sets (PTW sequels are promoted to the Sequels tab!)
    const watchedNonPtwEntries = entries.filter((e) => e.status !== "PLAN_TO_WATCH");
    const nonPtwMal = new Set(watchedNonPtwEntries.map((e) => Number(e.malId)).filter((id) => id > 0));
    const nonPtwAl = new Set(watchedNonPtwEntries.map((e) => Number(e.anilistId)).filter((id) => id > 0));
    const nonPtwTitles = new Set<string>();
    const droppedMal = new Set<number>();
    const droppedAl = new Set<number>();
    const ptwMalSet = new Set(profile.ptwPool.map((e) => Number(e.malId)).filter((id) => id > 0));
    const ptwAlSet = new Set(profile.ptwPool.map((e) => Number(e.anilistId)).filter((id) => id > 0));
    const ptwTitles = new Set<string>();

    for (const e of profile.ptwPool) {
      if (e.title) ptwTitles.add(normalizeTitle(e.title));
      if (e.metadata?.titleEnglish) ptwTitles.add(normalizeTitle(e.metadata.titleEnglish));
      if (e.metadata?.titleNative) ptwTitles.add(normalizeTitle(e.metadata.titleNative));
    }

    const prequelScoreLookup = new Map<number, { score: number; title: string }>();
    const priorityScoreLookup = new Map<number, number>();

    for (const e of watchedNonPtwEntries) {
      if (e.title) nonPtwTitles.add(normalizeTitle(e.title));
      if (e.metadata?.titleEnglish) nonPtwTitles.add(normalizeTitle(e.metadata.titleEnglish));
      if (e.metadata?.titleNative) nonPtwTitles.add(normalizeTitle(e.metadata.titleNative));

      if (e.status === "DROPPED") {
        if (e.malId) droppedMal.add(Number(e.malId));
        if (e.anilistId) droppedAl.add(Number(e.anilistId));
      }

      if (e.malId) {
        prequelScoreLookup.set(Number(e.malId), { score: e.score, title: e.title });
        priorityScoreLookup.set(Number(e.malId), e.score || 0);
      }
      if (e.anilistId) {
        prequelScoreLookup.set(Number(e.anilistId), { score: e.score, title: e.title });
        priorityScoreLookup.set(Number(e.anilistId), e.score || 0);
      }
    }

    // Scan ALL non-PTW watched/completed/on-hold/dropped entries (up to 1,500) via lean aliased queries
    const sequelCandidatesSource = watchedNonPtwEntries.filter((e) => !e.isExplicit).slice(0, 1500);

    const sequelQueryPromise = customPtwOnly
      ? Promise.resolve({
          hits: [],
          allSequelMalIds: [] as number[],
          allSequelAlIds: [] as number[],
          prequelBySequelAlId: new Map<
            number,
            { prequelMalId?: number; prequelAnilistId: number; prequelTitle: string }
          >(),
        })
      : discoverSequelsForWatched({
          malIds: sequelCandidatesSource.map((e) => e.malId).filter((id): id is number => Boolean(id)),
          anilistIds: sequelCandidatesSource
            .map((e) => e.anilistId)
            .filter((id): id is number => Boolean(id)),
          excludeNonPtwMalIds: nonPtwMal,
          excludeNonPtwAlIds: nonPtwAl,
          droppedMalIds: droppedMal,
          droppedAlIds: droppedAl,
          priorityScoreLookup,
          maxRichFetch: 36,
        });

    // ---- MODE B: Fresh Discovery Candidates (NOT on any list) ----
    const topGenres = profile.topGenres.map((g) => g.name);
    const topTags = profile.topTags.map((t) => t.name);
    const avoidGenres = profile.avoidGenres
      .filter((ag) => !topGenres.slice(0, 3).includes(ag.name) && !vibe.genres.includes(ag.name))
      .map((g) => g.name);

    const rawDiscoveries: AnimeMetadata[] = [];

    if (customPtwOnly) {
      // Skip broad discovery when user asked to rank ONLY their custom PTW list
    } else if (vibe.hasStrictConstraint) {
      // Dedicated AniList GraphQL search using the EXACT Refine constraints!
      const refinedResults = await discoverByGenresAndTags({
        genres: vibe.genres,
        tags: vibe.tags,
        excludeGenres: Array.from(new Set([...vibe.excludeGenres])),
        excludeTags: vibe.excludeTags,
        excludeIds: Array.from(excludedAl),
        hiddenGemMode: effectiveHiddenGem,
        minScore: vibe.minScore,
        maxScore: vibe.maxScore,
        minEpisodes: vibe.minEpisodes,
        maxEpisodes: vibe.maxEpisodes,
        minYear: vibe.minYear,
        maxYear: vibe.maxYear,
        format: vibe.format,
        perPage: 50,
      });
      rawDiscoveries.push(...refinedResults);

      // If strict page 1 yielded < 6 unseen matches, pull page 2 too
      if (refinedResults.length >= 20) {
        const page2 = await discoverByGenresAndTags({
          genres: vibe.genres,
          tags: vibe.tags,
          excludeGenres: Array.from(new Set([...vibe.excludeGenres])),
          excludeTags: vibe.excludeTags,
          excludeIds: Array.from(excludedAl),
          hiddenGemMode: effectiveHiddenGem,
          minScore: vibe.minScore,
          maxScore: vibe.maxScore,
          minEpisodes: vibe.minEpisodes,
          maxEpisodes: vibe.maxEpisodes,
          minYear: vibe.minYear,
          maxYear: vibe.maxYear,
          format: vibe.format,
          page: 2,
          perPage: 50,
        });
        rawDiscoveries.push(...page2);
      }
    } else {
      // Default personalized discovery from staff overlaps, favorite recs, and taste tags
      const keyStaffIds: number[] = [];
      for (const fav of profile.favorites.slice(0, 10)) {
        for (const s of fav.metadata?.staff ?? []) {
          if (s.id && /director|series composition|original creator/i.test(s.role)) {
            keyStaffIds.push(s.id);
          }
        }
      }

      const favAlIds = profile.favorites
        .map((f) => f.anilistId ?? f.metadata?.anilistId)
        .filter((id): id is number => Boolean(id));

      const [tagResults, staffResults, recResults] = await Promise.all([
        discoverByGenresAndTags({
          genres: topGenres.slice(0, 3),
          tags: topTags.slice(0, 3),
          excludeGenres: avoidGenres.slice(0, 3),
          excludeIds: Array.from(excludedAl),
          hiddenGemMode: effectiveHiddenGem,
          perPage: 35,
        }),
        settings.staffStudioWeighting
          ? discoverByStaffIds(keyStaffIds)
          : Promise.resolve([]),
        discoverRecommendationsFromFavorites(favAlIds),
      ]);

      rawDiscoveries.push(...staffResults, ...recResults, ...tagResults);

      if (rawDiscoveries.length < 8) {
        const topFavMalId = profile.favorites.find((f) => f.malId)?.malId;
        if (topFavMalId) {
          const jikanRecs = await fetchJikanRecommendations(topFavMalId);
          rawDiscoveries.push(...jikanRecs);
        }
      }
      if (rawDiscoveries.length < 8) {
        rawDiscoveries.push(...SAMPLE_DISCOVERY_CATALOG);
      }
    }

    // ---- MODE C: Aired Sequels to Previously Watched Anime ----
    const sequelScan = await sequelQueryPromise;
    const sequelMalIds = new Set<number>(sequelScan.allSequelMalIds);
    const sequelAlIds = new Set<number>(sequelScan.allSequelAlIds);
    const sequels: RecommendationItem[] = [];
    const seenSequelKeys = new Set<string>();

    const buildSequelItem = (
      meta: AnimeMetadata,
      prequelInfo: { prequelMalId?: number; prequelAnilistId?: number; prequelTitle: string }
    ): RecommendationItem | null => {
      if (isNotYetAired(meta)) return null;
      const fmt = (meta.format ?? "").toUpperCase();
      if (!vibe.format && (fmt === "OVA" || fmt === "SPECIAL" || fmt === "MUSIC")) return null;

      const normT = normalizeTitle(meta.title);
      const normE = meta.titleEnglish ? normalizeTitle(meta.titleEnglish) : "";
      const normN = meta.titleNative ? normalizeTitle(meta.titleNative) : "";
      const alreadyHandled =
        (meta.malId && nonPtwMal.has(Number(meta.malId))) ||
        (meta.anilistId && nonPtwAl.has(Number(meta.anilistId))) ||
        (normT && nonPtwTitles.has(normT)) ||
        (normE && nonPtwTitles.has(normE)) ||
        (normN && nonPtwTitles.has(normN));
      if (alreadyHandled) return null;

      if (
        (prequelInfo.prequelMalId && droppedMal.has(prequelInfo.prequelMalId)) ||
        (prequelInfo.prequelAnilistId && droppedAl.has(prequelInfo.prequelAnilistId))
      ) {
        return null;
      }

      if (matchesHardExclusion(meta, settings.exclusions)) return null;
      if (vibe.hasStrictConstraint && !matchesVibeConstraints(meta, vibe).strictPass) return null;

      const key = meta.anilistId ? `al:${meta.anilistId}` : meta.malId ? `mal:${meta.malId}` : `t:${normT}`;
      if (seenSequelKeys.has(key)) return null;
      seenSequelKeys.add(key);

      if (meta.malId) sequelMalIds.add(Number(meta.malId));
      if (meta.anilistId) sequelAlIds.add(Number(meta.anilistId));

      const matchedPrequel =
        (prequelInfo.prequelMalId ? prequelScoreLookup.get(prequelInfo.prequelMalId) : undefined) ??
        (prequelInfo.prequelAnilistId
          ? prequelScoreLookup.get(prequelInfo.prequelAnilistId)
          : undefined);
      const prequelScore = matchedPrequel?.score ?? 0;
      const prequelName = matchedPrequel?.title ?? prequelInfo.prequelTitle;
      const inPtw =
        (meta.malId ? ptwMalSet.has(Number(meta.malId)) : false) ||
        (meta.anilistId ? ptwAlSet.has(Number(meta.anilistId)) : false);

      const scoredSeq = scoreCandidate(meta, "SEQUEL", profile, settings);
      const boostScore = Math.min(
        98,
        Math.max(
          scoredSeq.deterministicScore,
          prequelScore >= 9 ? 95 : prequelScore >= 8 ? 91 : prequelScore >= 7 ? 86 : 81
        )
      );

      return {
        id: `seq:${candidateId(scoredSeq)}`,
        source: "SEQUEL",
        anilistId: meta.anilistId,
        malId: meta.malId,
        title: meta.title,
        titleEnglish: meta.titleEnglish,
        coverImage: meta.coverImage,
        bannerImage: meta.bannerImage,
        year: meta.seasonYear,
        episodes: meta.episodes,
        format: meta.format,
        studio: meta.studios[0] ?? "Unknown Studio",
        staffBadge: `Sequel to ${prequelName}${prequelScore > 0 ? ` (${prequelScore}/10)` : ""}`,
        sequelOf: prequelName,
        sequelPrequelScore: prequelScore > 0 ? prequelScore : undefined,
        inPtw,
        matchScore: boostScore,
        popularityRank: meta.popularityRank,
        averageScore: meta.averageScore,
        genres: meta.genres,
        tags: meta.tags.slice(0, 6).map((t) => t.name),
        whyItFits: `Direct continuation of ${prequelName}${
          prequelScore > 0 ? `, which you rated ${prequelScore}/10` : " from your watch history"
        }.${inPtw ? " It's already queued in your Plan-to-Watch list." : " It has aired and is ready to pick up."}${
          meta.averageScore ? ` Currently holds a ${(meta.averageScore / 10).toFixed(1)}/10 community score.` : ""
        }`,
        potentialCaveat:
          meta.averageScore && meta.averageScore < 72
            ? `Community rating (${(meta.averageScore / 10).toFixed(1)}/10) trails typical strong sequels — check whether the tone or studio changed.`
            : `As a continuation, you'll want the previous season's plot threads fresh in mind before diving back in.`,
        staff: meta.staff.slice(0, 5),
        synopsis: meta.synopsis,
        trailer: meta.trailer ?? null,
        siteUrl: meta.siteUrl,
        malUrl: meta.malUrl,
        sharedSignals: [`Sequel`, ...scoredSeq.sharedSignals].slice(0, 6),
        deterministicScore: boostScore,
      };
    };

    for (const hit of sequelScan.hits) {
      const item = buildSequelItem(hit.sequel, {
        prequelMalId: hit.prequelMalId,
        prequelAnilistId: hit.prequelAnilistId,
        prequelTitle: hit.prequelTitle,
      });
      if (item) sequels.push(item);
    }

    // Preliminary discovery filtering before reverse-checking candidate prequels
    let filteredOutAsSeen = 0;
    const seenCandidateIds = new Set<string>();
    const prelimDiscoveries: CandidateAnime[] = [];

    for (const meta of rawDiscoveries) {
      const normTitle = normalizeTitle(meta.title);
      const normEng = meta.titleEnglish ? normalizeTitle(meta.titleEnglish) : "";
      const normNative = meta.titleNative ? normalizeTitle(meta.titleNative) : "";

      const isAlreadyListed =
        (meta.malId && excludedMal.has(Number(meta.malId))) ||
        (meta.anilistId && excludedAl.has(Number(meta.anilistId))) ||
        (normTitle && excludedTitles.has(normTitle)) ||
        (normEng && excludedTitles.has(normEng)) ||
        (normNative && excludedTitles.has(normNative));

      if (isAlreadyListed) {
        filteredOutAsSeen++;
        continue;
      }

      if (isNotYetAired(meta)) continue;

      // Skip side-story OVA/SPECIAL/MUSIC entries unless explicitly requested
      const fmt = (meta.format ?? "").toUpperCase();
      if (!vibe.format && (fmt === "OVA" || fmt === "SPECIAL" || fmt === "MUSIC")) {
        continue;
      }

      if (matchesHardExclusion(meta, settings.exclusions)) continue;

      if (effectiveHiddenGem && isMainstreamPopular(meta)) {
        filteredOutAsPopular++;
        continue;
      }

      if (vibe.hasStrictConstraint && !matchesVibeConstraints(meta, vibe).strictPass) {
        continue;
      }

      const scored = scoreCandidate(meta, "NEW_DISCOVERY", profile, settings);
      const id = candidateId(scored);
      if (seenCandidateIds.has(id)) continue;
      seenCandidateIds.add(id);
      prelimDiscoveries.push(scored);
    }

    prelimDiscoveries.sort((a, b) => b.deterministicScore - a.deterministicScore);

    // Second-layer defense: reverse-check direct PREQUEL edges on top PTW & Discovery candidates
    // (catches multi-hop sequels whose previous season is in PTW/Sequels, ON_HOLD, or DROPPED)
    const ptwCheckSlice = rawPtwCandidates.slice(0, 45);
    const discCheckSlice = prelimDiscoveries.slice(0, 50);
    const prequelCheckIds = customPtwOnly
      ? []
      : Array.from(
          new Set(
            [...ptwCheckSlice, ...discCheckSlice]
              .map((c) => c.anilistId)
              .filter((id): id is number => Boolean(id))
          )
        );
    const candidatePrequelMap = await findCandidatePrequels(prequelCheckIds);

    const classifySequelCandidate = (meta: AnimeMetadata): "fresh" | "sequel_skip" => {
      const malId = meta.malId ? Number(meta.malId) : undefined;
      const alId = meta.anilistId ? Number(meta.anilistId) : undefined;

      // 1) Caught by full watched sequel scan
      if ((malId && sequelMalIds.has(malId)) || (alId && sequelAlIds.has(alId))) {
        const knownPrequel = alId ? sequelScan.prequelBySequelAlId.get(alId) : undefined;
        if (knownPrequel) {
          const item = buildSequelItem(meta, knownPrequel);
          if (item) sequels.push(item);
        }
        return "sequel_skip";
      }

      // 2) Caught by reverse PREQUEL check (direct prequel watched, dropped, in PTW, or itself a sequel)
      const prequels = alId ? candidatePrequelMap.get(alId) ?? [] : [];
      for (const pq of prequels) {
        const pqNorm = normalizeTitle(pq.title);
        const pqWatched =
          (pq.idMal && nonPtwMal.has(pq.idMal)) ||
          nonPtwAl.has(pq.id) ||
          (pqNorm && nonPtwTitles.has(pqNorm));

        if (pqWatched) {
          const item = buildSequelItem(meta, {
            prequelMalId: pq.idMal,
            prequelAnilistId: pq.id,
            prequelTitle: pq.title,
          });
          if (item) sequels.push(item);
          return "sequel_skip";
        }

        // Skip multi-hop sequels (e.g., Season 5 whose prequel Season 4 is in PTW or already a sequel)
        const pqListedOrSequel =
          (pq.idMal && (ptwMalSet.has(pq.idMal) || sequelMalIds.has(pq.idMal))) ||
          ptwAlSet.has(pq.id) ||
          sequelAlIds.has(pq.id) ||
          (pqNorm && ptwTitles.has(pqNorm));
        if (pqListedOrSequel) {
          return "sequel_skip";
        }
      }

      return "fresh";
    };

    const ptwCandidates: CandidateAnime[] = [];
    for (const cand of rawPtwCandidates) {
      if (!customPtwOnly && classifySequelCandidate(cand) === "sequel_skip") {
        continue;
      }
      ptwCandidates.push(cand);
      if (ptwCandidates.length >= 25) break;
    }

    const topDiscoveryCandidates: CandidateAnime[] = [];
    for (const cand of prelimDiscoveries) {
      if (classifySequelCandidate(cand) === "sequel_skip") {
        continue;
      }
      topDiscoveryCandidates.push(cand);
      if (topDiscoveryCandidates.length >= 25) break;
    }

    sequels.sort(
      (a, b) =>
        (b.sequelPrequelScore ?? 0) - (a.sequelPrequelScore ?? 0) ||
        Number(Boolean(b.inPtw)) - Number(Boolean(a.inPtw)) ||
        b.matchScore - a.matchScore
    );
    const finalSequels = sequels.slice(0, 18);

    const ptwMap = new Map(ptwCandidates.map((c) => [candidateId(c), c]));
    const discMap = new Map(topDiscoveryCandidates.map((c) => [candidateId(c), c]));

    // ---- Optional Server-Side LLM Curation Stage ----
    const clientGeminiKey = provider?.geminiApiKey?.trim();
    const serverGeminiKey = process.env.GEMINI_API_KEY?.trim();
    const geminiKey = clientGeminiKey || serverGeminiKey;
    const requestedGeminiModel =
      provider?.geminiModel?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-helium";
    const safeGeminiModel = /^gemini-2\.5/i.test(requestedGeminiModel)
      ? "gemini-helium"
      : requestedGeminiModel;

    const openaiBaseUrl = provider?.openaiBaseUrl?.trim() || process.env.OPENAI_BASE_URL?.trim();
    const openaiApiKey = provider?.openaiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim();
    const openaiModel = provider?.openaiModel?.trim() || process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

    let llmResult: LlmOutput | null = null;
    let engine: RecommendationResponse["engine"] = "algorithmic";
    let modelUsed = "Kura Affinity Engine";
    let notice: string | undefined;

    if (geminiKey || (openaiBaseUrl && openaiApiKey)) {
      const prompt = buildPrompt(
        profile,
        settings,
        ptwCandidates,
        topDiscoveryCandidates,
        vibe.labels
      );
      try {
        if (provider?.mode === "openai" && openaiBaseUrl && openaiApiKey) {
          llmResult = await runOpenAiCompatibleCuration(openaiBaseUrl, openaiApiKey, openaiModel, prompt);
          engine = "openai-compatible";
          modelUsed = openaiModel;
        } else if (geminiKey) {
          llmResult = await runGeminiCuration(geminiKey, safeGeminiModel, prompt);
          engine = "gemini";
          modelUsed = safeGeminiModel;
        }
      } catch (llmErr) {
        notice = `Used built-in Affinity Engine (${llmErr instanceof Error ? llmErr.message : "LLM unavailable"}).`;
      }
    }

    const baseFranchiseKey = (title: string) =>
      normalizeTitle(title.replace(/\((?:tv|ova|ona|movie|special|recap)\)/gi, ""));

    // Materialize PTW picks (up to 12 if customPtwOnly so users see a full ranking of their pasted list, else 6)
    const ptwLimit = customPtwOnly ? 12 : 6;
    const ptwPicks: RecommendationItem[] = [];
    const usedPtw = new Set<string>();
    const usedPtwBase = new Set<string>();
    if (llmResult?.ptwPicks?.length) {
      for (const pick of llmResult.ptwPicks) {
        const cand = ptwMap.get(pick.candidateId);
        if (!cand || usedPtw.has(pick.candidateId)) continue;
        const base = baseFranchiseKey(cand.title);
        if (!customPtwOnly && usedPtwBase.has(base)) continue;
        usedPtw.add(pick.candidateId);
        usedPtwBase.add(base);
        ptwPicks.push(materializeItem(cand, profile, vibe.labels, pick));
        if (ptwPicks.length >= ptwLimit) break;
      }
    }
    for (const cand of ptwCandidates) {
      if (ptwPicks.length >= ptwLimit) break;
      const id = candidateId(cand);
      const base = baseFranchiseKey(cand.title);
      if (usedPtw.has(id) || (!customPtwOnly && usedPtwBase.has(base))) continue;
      usedPtw.add(id);
      usedPtwBase.add(base);
      ptwPicks.push(materializeItem(cand, profile, vibe.labels));
    }

    // Materialize New Discoveries (up to 6)
    const discoveries: RecommendationItem[] = [];
    const usedDisc = new Set<string>();
    const usedDiscBase = new Set<string>();
    if (!customPtwOnly) {
      if (llmResult?.discoveries?.length) {
        for (const pick of llmResult.discoveries) {
          const cand = discMap.get(pick.candidateId);
          if (!cand || usedDisc.has(pick.candidateId)) continue;
          const base = baseFranchiseKey(cand.title);
          if (usedDiscBase.has(base)) continue;
          usedDisc.add(pick.candidateId);
          usedDiscBase.add(base);
          discoveries.push(materializeItem(cand, profile, vibe.labels, pick));
          if (discoveries.length >= 6) break;
        }
      }
      for (const cand of topDiscoveryCandidates) {
        if (discoveries.length >= 6) break;
        const id = candidateId(cand);
        const base = baseFranchiseKey(cand.title);
        if (usedDisc.has(id) || usedDiscBase.has(base)) continue;
        usedDisc.add(id);
        usedDiscBase.add(base);
        discoveries.push(materializeItem(cand, profile, vibe.labels));
      }
    }

    const topGenreList = profile.topGenres.slice(0, 3).map((g) => g.name).join(", ");
    const topStudioList = profile.topStudios.slice(0, 2).map((s) => s.name).join(" & ");

    let fallbackSummary: string;
    if (customPtwOnly) {
      fallbackSummary = `Ranked ${ptwPicks.length} of your custom Plan-to-Watch entries against ${profile.favorites.length} liked titles (${settings.minPositiveScore}+/10)${
        topGenreList ? ` centered on ${topGenreList}` : ""
      }.`;
    } else if (vibe.hasStrictConstraint) {
      fallbackSummary = `Refined against ${vibe.labels.join(" · ")} and ranked using your ${profile.favorites.length} liked titles (${settings.minPositiveScore}+/10)${
        topStudioList ? ` and studio affinity (${topStudioList})` : ""
      }.`;
    } else {
      fallbackSummary = `Built from ${profile.favorites.length} liked titles (${settings.minPositiveScore}+/10)${
        topGenreList ? ` centered on ${topGenreList}` : ""
      }${topStudioList ? ` with strong creative pull toward ${topStudioList}` : ""}. ${
        finalSequels.length > 0 ? `Found ${finalSequels.length} aired sequel${finalSequels.length === 1 ? "" : "s"} waiting in the Sequels tab! ` : ""
      }${
        effectiveHiddenGem
          ? "Hidden Gem Mode active — mainstream top-150 titles are filtered out."
          : "Balancing staff lineage, narrative tone, and your recent watch momentum."
      }`;
    }

    const response: RecommendationResponse = {
      recommendations: [...finalSequels.slice(0, 6), ...ptwPicks, ...discoveries].sort(
        (a, b) => b.matchScore - a.matchScore
      ),
      ptwPicks,
      discoveries,
      sequels: finalSequels,
      curationSummary: llmResult?.curationSummary?.trim() || fallbackSummary,
      engine,
      modelUsed,
      generatedAt: Date.now(),
      notice,
      activeFilters: vibe.labels,
      customPtwOnly,
      stats: {
        ptwCandidatesEvaluated: ptwCandidates.length,
        discoveryCandidatesEvaluated: topDiscoveryCandidates.length,
        sequelsFound: finalSequels.length,
        filteredOutAsSeen,
        filteredOutAsPopular,
      },
    };

    return NextResponse.json(response);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate recommendations." },
      { status: 500 }
    );
  }
}
