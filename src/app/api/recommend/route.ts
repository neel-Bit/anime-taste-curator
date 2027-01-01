import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  discoverByGenresAndTags,
  discoverByStaffIds,
  discoverRecommendationsFromFavorites,
  fetchAniListMediaByMalIds,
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
import type {
  AnimeEntry,
  AnimeMetadata,
  CandidateAnime,
  RecommendationItem,
  RecommendationResponse,
  TasteProfile,
  TasteSettings,
} from "@/lib/types";

const BodySchema = z.object({
  entries: z.array(z.any()).min(1).max(4000),
  settings: z.object({
    hiddenGemMode: z.boolean().default(false),
    staffStudioWeighting: z.boolean().default(true),
    recentMoodWeight: z.number().min(0).max(1).default(0.65),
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
  discoveryCandidates: CandidateAnime[]
): string {
  const favoritesSummary = profile.favorites.slice(0, 12).map((f) => ({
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
- Favorites (score >= 8 or starred): ${JSON.stringify(favoritesSummary)}
- Recently Watched (current mood): ${JSON.stringify(recentSummary)}
- Dropped / Low-Rated Patterns (negative signals): ${JSON.stringify(dislikeSummary)}
- Top Recurring Studios: ${profile.topStudios.slice(0, 6).map((s) => s.name).join(", ") || "N/A"}
- Top Recurring Directors/Writers: ${[...profile.topDirectors, ...profile.topComposers].slice(0, 6).map((s) => s.name).join(", ") || "N/A"}
- Top Affinity Tags: ${profile.topTags.slice(0, 10).map((t) => t.name).join(", ") || "N/A"}
- Patterns to Watch Out For / Avoid: ${profile.avoidTags.slice(0, 8).map((t) => t.name).join(", ") || "N/A"}

USER CURATION TUNING:
- Hidden Gem Mode: ${settings.hiddenGemMode ? "ON (prefer lesser-known gems outside top 150)" : "OFF"}
- Staff & Studio Weighting: ${settings.staffStudioWeighting ? "ON (heavily highlight shared directors/writers/studios)" : "BALANCED"}
- Hard Exclusions: ${settings.exclusions.length ? settings.exclusions.join(", ") : "None"}
- Max Episode Preference: ${settings.maxEpisodes ? `${settings.maxEpisodes} episodes or fewer` : "Any"}
- Refine Vibe Prompt: ${settings.vibePrompt ? `"${settings.vibePrompt}"` : "None"}

CANDIDATE POOL A — FROM USER'S PLAN-TO-WATCH (pick up to 6 best matches for right now):
${JSON.stringify(ptwCandidates.map(formatCandidateForPrompt))}

CANDIDATE POOL B — NEW DISCOVERIES (NOT on user's list; pick up to 6 best fresh recommendations):
${JSON.stringify(discoveryCandidates.map(formatCandidateForPrompt))}

STRICT INSTRUCTIONS:
1. Only pick IDs that exist verbatim in Candidate Pool A (for ptwPicks) and Candidate Pool B (for discoveries). Never invent titles or IDs.
2. For EVERY pick:
   - "matchScore": calibrated integer 68-98 reflecting true fit (don't give everything 95+).
   - "staffBadge": concise badge if there is a real staff/studio link (e.g. "Same Director as Monster"), otherwise omit or "".
   - "whyItFits": 2 specific sentences linking narrative, pacing, directing, or writing style directly to named favorites and recent watches.
   - "potentialCaveat": 1 honest, specific sentence warning why the user might bounce off it based on their dropped/low-rated patterns or pacing risks.
3. Return strictly valid JSON matching the requested schema.`;
}

function buildFallbackCopy(
  candidate: CandidateAnime,
  profile: TasteProfile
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
      `Strong structural overlap across ${shared}, matching the sensibility behind ${favRef}${secondFav ? ` and ${secondFav}` : ""}.`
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
    whyParts.push(
      `At ${candidate.episodes} focused ${candidate.episodes === 1 ? "episode" : "episodes"}, it delivers a tight narrative arc without padded detour arcs.`
    );
  } else if (candidate.averageScore && candidate.averageScore >= 80) {
    whyParts.push(
      `Consistently acclaimed (${candidate.averageScore}% community score) for disciplined pacing and character work.`
    );
  } else {
    whyParts.push(
      `Offers a distinct atmosphere from ${candidate.studios[0] || "its production team"} that complements your recent viewing mood.`
    );
  }

  let potentialCaveat: string;
  if (avoidSample && avoidTag && candidate.tags.some((t) => t.name === avoidTag)) {
    potentialCaveat = `Shares the "${avoidTag}" element present in ${avoidSample}, so gauge whether its execution feels grounded enough for you.`;
  } else if (candidate.episodes && candidate.episodes >= 30) {
    potentialCaveat = `At ${candidate.episodes} episodes, it asks for a longer slow-burn commitment than a single-cour show.`;
  } else if (candidate.averageScore && candidate.averageScore < 78) {
    potentialCaveat = `Its deliberate, unconventional pacing divides casual viewers compared to tighter mainstream picks.`;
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
  llmPick?: LlmPick
): RecommendationItem {
  const fallback = buildFallbackCopy(c, profile);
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
    staffBadge: (llmPick?.staffBadge?.trim() || fallback.staffBadge || undefined),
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
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }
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

  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI-compatible endpoint returned empty content.");
  }
  const cleaned = content.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(cleaned) as LlmOutput;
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
    const settings: TasteSettings = parsed.data.settings;
    const provider = parsed.data.provider;

    // Build initial taste profile
    let profile = buildTasteProfile(entries, settings.recentMoodWeight);

    // Build strict exclusion sets across ALL statuses
    const excludedMal = new Set(profile.excludedMalIds);
    const excludedAl = new Set(profile.excludedAnilistIds);
    const excludedTitles = new Set(profile.excludedNormalizedTitles);

    // Ensure key favorites & top PTW entries have AniList metadata when missing
    const unenrichedPtw = profile.ptwPool.filter((e) => !e.metadata).slice(0, 20);
    const unenrichedFavs = profile.favorites.filter((e) => !e.metadata).slice(0, 10);
    const toEnrich = [...unenrichedFavs, ...unenrichedPtw];
    if (toEnrich.length > 0) {
      const malIds = toEnrich.map((e) => e.malId).filter((id): id is number => Boolean(id));
      const enrichedMap = malIds.length ? await fetchAniListMediaByMalIds(malIds) : new Map<number, AnimeMetadata>();

      for (const entry of toEnrich) {
        if (entry.malId && enrichedMap.has(entry.malId)) {
          entry.metadata = enrichedMap.get(entry.malId)!;
          entry.anilistId = entry.metadata.anilistId;
        } else if (!entry.metadata) {
          const searched = await searchAniListMediaByTitle(entry.title);
          if (searched) {
            entry.metadata = searched;
            entry.anilistId = searched.anilistId;
            if (!entry.malId && searched.malId) entry.malId = searched.malId;
          }
        }
      }
      // Rebuild taste profile with enriched data
      profile = buildTasteProfile(entries, settings.recentMoodWeight);
      profile.excludedMalIds.forEach((id) => excludedMal.add(id));
      profile.excludedAnilistIds.forEach((id) => excludedAl.add(id));
      profile.excludedNormalizedTitles.forEach((t) => excludedTitles.add(t));
    }

    // ---- MODE A: Candidates from User's PTW ----
    let filteredOutAsPopular = 0;
    const ptwCandidates: CandidateAnime[] = profile.ptwPool
      .filter((entry) => entry.metadata)
      .filter((entry) => {
        const meta = entry.metadata!;
        if (matchesHardExclusion(meta, settings.exclusions)) return false;
        if (settings.hiddenGemMode && isMainstreamPopular(meta)) {
          filteredOutAsPopular++;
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
      .sort((a, b) => b.deterministicScore - a.deterministicScore)
      .slice(0, 25);

    // ---- MODE B: Fresh Discovery Candidates (NOT on any list) ----
    const topGenres = profile.topGenres.map((g) => g.name);
    const topTags = profile.topTags.map((t) => t.name);
    const avoidGenres = profile.avoidGenres
      .filter((ag) => !topGenres.slice(0, 3).includes(ag.name))
      .map((g) => g.name);

    const keyStaffIds: number[] = [];
    for (const fav of profile.favorites.slice(0, 8)) {
      for (const s of fav.metadata?.staff ?? []) {
        if (s.id && /director|series composition|original creator/i.test(s.role)) {
          keyStaffIds.push(s.id);
        }
      }
    }

    const favAlIds = profile.favorites
      .map((f) => f.anilistId ?? f.metadata?.anilistId)
      .filter((id): id is number => Boolean(id));

    // Fetch discovery pools from AniList (parallel-safe through queue)
    const [tagResults, staffResults, recResults] = await Promise.all([
      discoverByGenresAndTags({
        genres: topGenres.slice(0, 3),
        tags: topTags.slice(0, 3),
        excludeGenres: avoidGenres.slice(0, 3),
        excludeIds: Array.from(excludedAl),
        hiddenGemMode: settings.hiddenGemMode,
        perPage: 30,
      }),
      settings.staffStudioWeighting
        ? discoverByStaffIds(keyStaffIds)
        : Promise.resolve([]),
      discoverRecommendationsFromFavorites(favAlIds),
    ]);

    const rawDiscoveries: AnimeMetadata[] = [...staffResults, ...recResults, ...tagResults];

    // If AniList returned very few (e.g., network restriction or niche profile), try Jikan + offline catalog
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

    let filteredOutAsSeen = 0;
    const seenCandidateIds = new Set<string>();
    const discoveryCandidates: CandidateAnime[] = [];

    for (const meta of rawDiscoveries) {
      const normTitle = normalizeTitle(meta.title);
      const normEng = meta.titleEnglish ? normalizeTitle(meta.titleEnglish) : "";

      const isAlreadyListed =
        (meta.malId && excludedMal.has(meta.malId)) ||
        (meta.anilistId && excludedAl.has(meta.anilistId)) ||
        (normTitle && excludedTitles.has(normTitle)) ||
        (normEng && excludedTitles.has(normEng));

      if (isAlreadyListed) {
        filteredOutAsSeen++;
        continue;
      }

      if (matchesHardExclusion(meta, settings.exclusions)) continue;

      if (settings.hiddenGemMode && isMainstreamPopular(meta)) {
        filteredOutAsPopular++;
        continue;
      }

      const scored = scoreCandidate(meta, "NEW_DISCOVERY", profile, settings);
      const id = candidateId(scored);
      if (seenCandidateIds.has(id)) continue;
      seenCandidateIds.add(id);
      discoveryCandidates.push(scored);
    }

    // If offline catalog had covers missing, keep sorted top 25
    discoveryCandidates.sort((a, b) => b.deterministicScore - a.deterministicScore);
    const topDiscoveryCandidates = discoveryCandidates.slice(0, 25);

    // Build lookup maps so we ALWAYS render verified metadata
    const ptwMap = new Map(ptwCandidates.map((c) => [candidateId(c), c]));
    const discMap = new Map(topDiscoveryCandidates.map((c) => [candidateId(c), c]));

    // ---- LLM Curation Stage ----
    const clientGeminiKey = provider?.geminiApiKey?.trim();
    const serverGeminiKey = process.env.GEMINI_API_KEY?.trim();
    const geminiKey = clientGeminiKey || serverGeminiKey;
    const requestedGeminiModel = provider?.geminiModel?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-helium";
    // Substitute deprecated 2.5 models if entered manually
    const safeGeminiModel = /^gemini-2\.5/i.test(requestedGeminiModel)
      ? "gemini-helium"
      : requestedGeminiModel;

    const openaiBaseUrl = provider?.openaiBaseUrl?.trim() || process.env.OPENAI_BASE_URL?.trim();
    const openaiApiKey = provider?.openaiApiKey?.trim() || process.env.OPENAI_API_KEY?.trim();
    const openaiModel = provider?.openaiModel?.trim() || process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

    let llmResult: LlmOutput | null = null;
    let engine: RecommendationResponse["engine"] = "algorithmic";
    let modelUsed = "Kura Affinity Engine v1";
    let notice: string | undefined;

    const prompt = buildPrompt(profile, settings, ptwCandidates, topDiscoveryCandidates);

    try {
      if (provider?.mode === "openai" && openaiBaseUrl && openaiApiKey) {
        llmResult = await runOpenAiCompatibleCuration(openaiBaseUrl, openaiApiKey, openaiModel, prompt);
        engine = "openai-compatible";
        modelUsed = openaiModel;
      } else if (geminiKey) {
        llmResult = await runGeminiCuration(geminiKey, safeGeminiModel, prompt);
        engine = "gemini";
        modelUsed = safeGeminiModel;
      } else if (openaiBaseUrl && openaiApiKey) {
        llmResult = await runOpenAiCompatibleCuration(openaiBaseUrl, openaiApiKey, openaiModel, prompt);
        engine = "openai-compatible";
        modelUsed = openaiModel;
      } else {
        notice =
          "Curated by Kura's built-in Affinity Engine (no AI API key required). Optional Gemini / OpenAI keys can be added under Settings if you want LLM-rewritten commentary.";
      }
    } catch (llmErr) {
      notice = `AI reasoning fell back to deterministic curation: ${
        llmErr instanceof Error ? llmErr.message : "Unknown LLM error"
      }`;
    }

    const baseFranchiseKey = (title: string) =>
      normalizeTitle(title.replace(/\((?:tv|ova|ona|movie|special|recap)\)/gi, ""));

    // Materialize PTW picks (up to 6)
    const ptwPicks: RecommendationItem[] = [];
    const usedPtw = new Set<string>();
    const usedPtwBase = new Set<string>();
    if (llmResult?.ptwPicks?.length) {
      for (const pick of llmResult.ptwPicks) {
        const cand = ptwMap.get(pick.candidateId);
        if (!cand || usedPtw.has(pick.candidateId)) continue;
        const base = baseFranchiseKey(cand.title);
        if (usedPtwBase.has(base)) continue;
        usedPtw.add(pick.candidateId);
        usedPtwBase.add(base);
        ptwPicks.push(materializeItem(cand, profile, pick));
        if (ptwPicks.length >= 6) break;
      }
    }
    for (const cand of ptwCandidates) {
      if (ptwPicks.length >= 6) break;
      const id = candidateId(cand);
      const base = baseFranchiseKey(cand.title);
      if (usedPtw.has(id) || usedPtwBase.has(base)) continue;
      usedPtw.add(id);
      usedPtwBase.add(base);
      ptwPicks.push(materializeItem(cand, profile));
    }

    // Materialize New Discoveries (up to 6)
    const discoveries: RecommendationItem[] = [];
    const usedDisc = new Set<string>();
    const usedDiscBase = new Set<string>();
    if (llmResult?.discoveries?.length) {
      for (const pick of llmResult.discoveries) {
        const cand = discMap.get(pick.candidateId);
        if (!cand || usedDisc.has(pick.candidateId)) continue;
        const base = baseFranchiseKey(cand.title);
        if (usedDiscBase.has(base)) continue;
        usedDisc.add(pick.candidateId);
        usedDiscBase.add(base);
        discoveries.push(materializeItem(cand, profile, pick));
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
      discoveries.push(materializeItem(cand, profile));
    }

    const topGenreList = profile.topGenres.slice(0, 3).map((g) => g.name).join(", ");
    const topStudioList = profile.topStudios.slice(0, 2).map((s) => s.name).join(" & ");
    const fallbackSummary = `Built from ${profile.favorites.length} high-rated titles${
      topGenreList ? ` centered on ${topGenreList}` : ""
    }${topStudioList ? ` with strong creative pull toward ${topStudioList}` : ""}. ${
      settings.hiddenGemMode
        ? "Hidden Gem Mode active — mainstream top-150 titles are filtered out."
        : "Balancing staff lineage, narrative tone, and your recent watch momentum."
    }`;

    const response: RecommendationResponse = {
      recommendations: [...ptwPicks, ...discoveries].sort((a, b) => b.matchScore - a.matchScore),
      ptwPicks,
      discoveries,
      curationSummary: llmResult?.curationSummary?.trim() || fallbackSummary,
      engine,
      modelUsed,
      generatedAt: Date.now(),
      notice,
      stats: {
        ptwCandidatesEvaluated: ptwCandidates.length,
        discoveryCandidatesEvaluated: topDiscoveryCandidates.length,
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
