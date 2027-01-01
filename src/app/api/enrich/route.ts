import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { fetchAniListMediaByMalIds, searchAniListMediaByTitle } from "@/lib/anilist";
import type { AnimeMetadata } from "@/lib/types";

const EntrySchema = z.object({
  key: z.string(),
  malId: z.number().optional(),
  anilistId: z.number().optional(),
  title: z.string(),
  status: z.string(),
  score: z.number().optional().default(0),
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

    // Prioritize favorites, dislikes, watching, and top PTW entries
    const prioritized = [
      ...entries.filter((e) => e.score >= 8),
      ...entries.filter((e) => e.status === "DROPPED" || (e.score > 0 && e.score <= 5)),
      ...entries.filter((e) => e.status === "WATCHING"),
      ...entries.filter((e) => e.status === "PLAN_TO_WATCH"),
      ...entries.filter((e) => e.status === "COMPLETED" && e.score < 8),
    ];

    const seen = new Set<string>();
    const target = prioritized.filter((e) => {
      if (seen.has(e.key)) return false;
      seen.add(e.key);
      return true;
    }).slice(0, 60);

    const malIds = target
      .map((e) => e.malId)
      .filter((id): id is number => typeof id === "number" && id > 0);

    const malMap = await fetchAniListMediaByMalIds(malIds);
    for (const entry of target) {
      if (entry.malId && malMap.has(entry.malId)) {
        byKey[entry.key] = malMap.get(entry.malId)!;
      }
    }

    // Search by title for entries without MAL IDs (capped at 12 to keep response fast & respect rate limits)
    const missingTitleEntries = target.filter((e) => !byKey[e.key]).slice(0, 12);
    for (const entry of missingTitleEntries) {
      const found = await searchAniListMediaByTitle(entry.title);
      if (found) {
        byKey[entry.key] = found;
      }
    }

    return NextResponse.json({
      metadataByKey: byKey,
      enrichedCount: Object.keys(byKey).length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to enrich metadata." },
      { status: 500 }
    );
  }
}
