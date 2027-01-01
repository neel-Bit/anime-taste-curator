import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  fetchAniListMediaByIds,
  fetchAniListMediaByMalIds,
  searchAniListMediaByTitles,
} from "@/lib/anilist";
import { searchMalAnimeByTitles } from "@/lib/mal-search";
import type { AnimeMetadata } from "@/lib/types";

export const maxDuration = 60;

const EntrySchema = z.object({
  key: z.string(),
  malId: z.number().optional(),
  anilistId: z.number().optional(),
  title: z.string(),
  status: z.string(),
  score: z.number().optional().default(0),
  isCustomPtw: z.boolean().optional(),
});

const BodySchema = z.object({
  entries: z.array(EntrySchema).min(1).max(300),
});

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid entries payload." }, { status: 400 });
    }

    const entries = parsed.data.entries;
    const byKey: Record<string, AnimeMetadata> = {};

    // Prioritize custom PTW entries, then favorites (6+), dislikes, watching, and PTW
    const prioritized = [
      ...entries.filter((e) => e.isCustomPtw),
      ...entries.filter((e) => e.score >= 6),
      ...entries.filter((e) => e.status === "DROPPED" || (e.score > 0 && e.score <= 5)),
      ...entries.filter((e) => e.status === "WATCHING"),
      ...entries.filter((e) => e.status === "PLAN_TO_WATCH"),
      ...entries.filter((e) => e.status === "COMPLETED" && e.score < 6),
    ];

    const seen = new Set<string>();
    const target = prioritized
      .filter((e) => {
        if (seen.has(e.key)) return false;
        seen.add(e.key);
        return true;
      })
      .slice(0, 80);

    // 1. Batch fetch by AniList ID
    const alIds = target
      .map((e) => e.anilistId)
      .filter((id): id is number => typeof id === "number" && id > 0);
    if (alIds.length > 0) {
      const alMap = await fetchAniListMediaByIds(alIds);
      for (const entry of target) {
        if (entry.anilistId && alMap.has(entry.anilistId)) {
          byKey[entry.key] = alMap.get(entry.anilistId)!;
        }
      }
    }

    // 2. Batch fetch by MAL ID
    const malIds = target
      .filter((e) => !byKey[e.key])
      .map((e) => e.malId)
      .filter((id): id is number => typeof id === "number" && id > 0);
    if (malIds.length > 0) {
      const malMap = await fetchAniListMediaByMalIds(malIds);
      for (const entry of target) {
        if (!byKey[entry.key] && entry.malId && malMap.has(entry.malId)) {
          byKey[entry.key] = malMap.get(entry.malId)!;
        }
      }
    }

    // 3. Batched AniList title search fallback (up to 40)
    const missingTitleEntries = target.filter((e) => !byKey[e.key]).slice(0, 40);
    if (missingTitleEntries.length > 0) {
      try {
        const searchMap = await searchAniListMediaByTitles(
          missingTitleEntries.map((e) => e.title)
        );
        for (const entry of missingTitleEntries) {
          const found = searchMap.get(entry.title.trim().toLowerCase());
          if (found) {
            byKey[entry.key] = found;
          }
        }
      } catch {
        // Fall through to MAL API v2 fallback when AniList rate-limits
      }
    }

    // 4. Resilient MAL API v2 search fallback for anything still unresolved
    const stillMissing = missingTitleEntries.filter((e) => !byKey[e.key]);
    if (stillMissing.length > 0) {
      const malSearchMap = await searchMalAnimeByTitles(stillMissing.map((e) => e.title));
      for (const entry of stillMissing) {
        const found = malSearchMap.get(entry.title.trim().toLowerCase());
        if (found) {
          byKey[entry.key] = found;
        }
      }
    }

    return NextResponse.json({
      metadataByKey: byKey,
      enrichedCount: Object.keys(byKey).length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to enrich metadata.";
    const status = /rate-limiting|429/i.test(message) ? 429 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
