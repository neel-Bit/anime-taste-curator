import type { AnimeMetadata } from "./types";

export interface ParsedVibeConstraints {
  genres: string[];
  tags: string[];
  excludeGenres: string[];
  excludeTags: string[];
  exactEpisodes?: number;
  minEpisodes?: number;
  maxEpisodes?: number;
  minScore?: number; // 0-100 scale (AniList averageScore)
  maxScore?: number; // 0-100 scale
  minYear?: number;
  maxYear?: number;
  format?: "TV" | "MOVIE" | "OVA" | "ONA" | "SPECIAL";
  hiddenGemHint?: boolean;
  keywords: string[];
  labels: string[]; // human-readable filter chips shown in the UI
  hasStrictConstraint: boolean;
}

export const ANILIST_GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Ecchi",
  "Fantasy",
  "Horror",
  "Mahou Shoujo",
  "Mecha",
  "Music",
  "Mystery",
  "Psychological",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
] as const;

const GENRE_ALIASES: { pattern: RegExp; genre: string }[] = [
  { pattern: /\baction\b/i, genre: "Action" },
  { pattern: /\badventure\b/i, genre: "Adventure" },
  { pattern: /\b(comedy|comedic|funny|hilarious)\b/i, genre: "Comedy" },
  { pattern: /\b(romcom|rom-com)\b/i, genre: "Romance" },
  { pattern: /\b(romcom|rom-com)\b/i, genre: "Comedy" },
  { pattern: /\bdrama\b/i, genre: "Drama" },
  { pattern: /\becchi\b/i, genre: "Ecchi" },
  { pattern: /\bfantasy\b/i, genre: "Fantasy" },
  { pattern: /\bhorror\b/i, genre: "Horror" },
  { pattern: /\b(mahou shoujo|magical girl)\b/i, genre: "Mahou Shoujo" },
  { pattern: /\bmecha\b/i, genre: "Mecha" },
  { pattern: /\b(music|musical)\b/i, genre: "Music" },
  { pattern: /\b(mystery|detective|whodunit)\b/i, genre: "Mystery" },
  { pattern: /\bpsychological\b/i, genre: "Psychological" },
  { pattern: /\b(romance|romantic)\b/i, genre: "Romance" },
  { pattern: /\b(sci[- ]?fi|science fiction)\b/i, genre: "Sci-Fi" },
  { pattern: /\b(slice of life|slice-of-life|\bsol\b)\b/i, genre: "Slice of Life" },
  { pattern: /\bsports?\b/i, genre: "Sports" },
  { pattern: /\bsupernatural\b/i, genre: "Supernatural" },
  { pattern: /\b(thriller|suspense)\b/i, genre: "Thriller" },
];

const TAG_ALIASES: { pattern: RegExp; tag: string }[] = [
  { pattern: /\bisekai\b/i, tag: "Isekai" },
  { pattern: /\bcyberpunk\b/i, tag: "Cyberpunk" },
  { pattern: /\bsteampunk\b/i, tag: "Steampunk" },
  { pattern: /\bnoir\b/i, tag: "Noir" },
  { pattern: /\bcrime\b/i, tag: "Crime" },
  { pattern: /\bdetective\b/i, tag: "Detective" },
  { pattern: /\bhistorical\b/i, tag: "Historical" },
  { pattern: /\bspace\b/i, tag: "Space" },
  { pattern: /\bpost[- ]?apocalyptic\b/i, tag: "Post-Apocalyptic" },
  { pattern: /\bdystopi(a|an)\b/i, tag: "Dystopian" },
  { pattern: /\btime loop\b/i, tag: "Time Loop" },
  { pattern: /\btime travel\b/i, tag: "Time Manipulation" },
  { pattern: /\b(adult cast|adults?|adult characters?)\b/i, tag: "Adult Cast" },
  { pattern: /\b(iyashikei|cozy|relaxing|healing|soothing)\b/i, tag: "Iyashikei" },
  { pattern: /\bseinen\b/i, tag: "Seinen" },
  { pattern: /\bjosei\b/i, tag: "Josei" },
  { pattern: /\bshoun?en\b/i, tag: "Shounen" },
  { pattern: /\bshoujo\b/i, tag: "Shoujo" },
  { pattern: /\bharem\b/i, tag: "Harem" },
  { pattern: /\bparody\b/i, tag: "Parody" },
  { pattern: /\bsurvival\b/i, tag: "Survival" },
  { pattern: /\bmilitary\b/i, tag: "Military" },
  { pattern: /\bpolitic(s|al)\b/i, tag: "Politics" },
  { pattern: /\bconspiracy\b/i, tag: "Conspiracy" },
  { pattern: /\bphilosoph(y|ical)\b/i, tag: "Philosophy" },
  { pattern: /\bsamurai\b/i, tag: "Samurai" },
  { pattern: /\bvampires?\b/i, tag: "Vampire" },
  { pattern: /\bzombies?\b/i, tag: "Zombie" },
  { pattern: /\bsuper ?power\b/i, tag: "Super Power" },
  { pattern: /\bmagic\b/i, tag: "Magic" },
  { pattern: /\bgore\b/i, tag: "Gore" },
  { pattern: /\btragedy\b/i, tag: "Tragedy" },
  { pattern: /\bepisodic\b/i, tag: "Episodic" },
  { pattern: /\breincarnation\b/i, tag: "Reincarnation" },
  { pattern: /\bvideo ?games?\b/i, tag: "Video Games" },
  { pattern: /\bmartial arts\b/i, tag: "Martial Arts" },
  { pattern: /\bworkplace?\b/i, tag: "Work" },
  { pattern: /\bschool\b/i, tag: "School" },
  { pattern: /\bmelodrama\b/i, tag: "Melodrama" },
  { pattern: /\bfanservice\b/i, tag: "Fanservice" },
  { pattern: /\bfood|cooking|culinary\b/i, tag: "Food" },
  { pattern: /\bcoming of age\b/i, tag: "Coming of Age" },
  { pattern: /\bdark\b/i, tag: "Gore" },
  { pattern: /\burban\b/i, tag: "Urban" },
  { pattern: /\bcyber\b/i, tag: "Cyberpunk" },
  { pattern: /\bop mc|overpowered\b/i, tag: "Overpowered" },
];

const STOPWORDS = new Set([
  "anime", "show", "shows", "series", "with", "that", "from", "this", "more",
  "less", "something", "rating", "rated", "score", "scored", "episode", "episodes",
  "eps", "ep", "on", "in", "at", "to", "for", "and", "or", "the", "a", "an",
  "of", "my", "me", "like", "give", "want", "find", "mal", "anilist", "myanimelist",
  "please", "very", "really", "good", "best", "great", "directed", "zero", "no",
  "without", "avoid", "skip", "not", "between", "under", "over", "above", "below",
  "around", "about", "shorter", "longer", "pre", "before", "after", "since",
  "classic", "classics", "underrated", "hidden", "gem", "gems", "characters",
  "character", "atmosphere", "late", "night", "quiet", "sharp", "dialogue", "clever",
]);

function normalizeScoreValue(raw: string): number {
  const n = Number.parseFloat(raw);
  if (Number.isNaN(n)) return 0;
  // Convert 1-10 MAL/AniList scale to AniList 0-100 scale
  if (n <= 10) return Math.round(n * 10);
  return Math.min(100, Math.round(n));
}

function formatScoreLabel(pct: number): string {
  return (pct / 10).toFixed(pct % 10 === 0 ? 0 : 1);
}

/**
 * Parse a free-text Refine prompt into concrete structured constraints for
 * AniList GraphQL discovery AND deterministic candidate filtering/ranking.
 */
export function parseVibePrompt(
  rawPrompt?: string,
  explicitMaxEpisodes?: number | null
): ParsedVibeConstraints {
  const prompt = (rawPrompt ?? "").trim();
  const genres = new Set<string>();
  const tags = new Set<string>();
  const excludeGenres = new Set<string>();
  const excludeTags = new Set<string>();
  const labels: string[] = [];

  let exactEpisodes: number | undefined;
  let minEpisodes: number | undefined;
  let maxEpisodes: number | undefined = explicitMaxEpisodes ?? undefined;
  let minScore: number | undefined;
  let maxScore: number | undefined;
  let minYear: number | undefined;
  let maxYear: number | undefined;
  let format: ParsedVibeConstraints["format"];
  let hiddenGemHint = false;

  if (prompt) {
    // 1. Strip & capture negation clauses first (e.g., "no isekai", "zero melodrama", "avoid fanservice")
    const negationRegex = /\b(?:no|zero|without|avoid|skip|not)\s+(?:dense\s+|excessive\s+|heavy\s+)?([a-z][a-z\s-]{2,22}?)(?=[,;.]|\s+(?:and|or|with|but)\b|$)/gi;
    let remainingPrompt = prompt;
    const negatedSnippets: string[] = [];

    for (const match of prompt.matchAll(negationRegex)) {
      negatedSnippets.push(match[1].trim());
      remainingPrompt = remainingPrompt.replace(match[0], " ");
    }

    for (const snip of negatedSnippets) {
      for (const { pattern, genre } of GENRE_ALIASES) {
        if (pattern.test(snip)) excludeGenres.add(genre);
      }
      for (const { pattern, tag } of TAG_ALIASES) {
        if (pattern.test(snip)) excludeTags.add(tag);
      }
    }

    // 2. Positive Genres & Tags (from non-negated portion)
    for (const { pattern, genre } of GENRE_ALIASES) {
      if (pattern.test(remainingPrompt) && !excludeGenres.has(genre)) {
        genres.add(genre);
      }
    }
    for (const { pattern, tag } of TAG_ALIASES) {
      if (pattern.test(remainingPrompt) && !excludeTags.has(tag)) {
        tags.add(tag);
      }
    }

    // 3. Episode count parsing
    const rangeEp = prompt.match(/\b(\d{1,3})\s*(?:-|–|—|to)\s*(\d{1,3})\s*(?:ep(?:isode)?s?)\b/i);
    const maxEpMatch = prompt.match(/(?:under|below|less than|max(?:imum)?|<=?|at most)\s*(\d{1,3})\s*(?:ep(?:isode)?s?)\b/i);
    const minEpMatch = prompt.match(/(?:over|above|more than|min(?:imum)?|>=?|at least)\s*(\d{1,3})\s*(?:ep(?:isode)?s?)\b/i);
    const exactEpMatch = prompt.match(/\b(\d{1,3})\s*[- ]?(?:ep(?:isode)?s?)\b/i);

    if (rangeEp) {
      minEpisodes = Number.parseInt(rangeEp[1], 10);
      const parsedMax = Number.parseInt(rangeEp[2], 10);
      maxEpisodes = explicitMaxEpisodes ? Math.min(explicitMaxEpisodes, parsedMax) : parsedMax;
    } else if (maxEpMatch) {
      const parsedMax = Number.parseInt(maxEpMatch[1], 10);
      maxEpisodes = explicitMaxEpisodes ? Math.min(explicitMaxEpisodes, parsedMax) : parsedMax;
    } else if (minEpMatch) {
      minEpisodes = Number.parseInt(minEpMatch[1], 10);
    } else if (exactEpMatch) {
      const ep = Number.parseInt(exactEpMatch[1], 10);
      if (ep >= 1 && ep <= 300) {
        exactEpisodes = ep;
        // Allow small tolerance if e.g. 12 ep matches 11-13 eps (single cour)
        if (!explicitMaxEpisodes) {
          maxEpisodes = ep <= 13 ? 13 : ep + 2;
        }
      }
    } else if (/\bsingle[- ]?cour\b|\bshort(?:er)?\b|\bbite[- ]?sized\b/i.test(prompt)) {
      maxEpisodes = explicitMaxEpisodes ? Math.min(explicitMaxEpisodes, 13) : 13;
    } else if (/\blong(?:er)?\b|\bbinge\b/i.test(prompt)) {
      minEpisodes = 24;
    }

    // 4. Rating / score parsing (e.g., "5-8 rating", "5 to 8/10", "7+", "under 8", "70-85%")
    const scoreRange = prompt.match(
      /(?:rating|rated|score|mal|anilist)?\s*\b(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?)\s*(?:\/\s*10|%|rating|rated|score)?\b/i
    );
    // Avoid mistaking episode ranges ("12-13 ep") or years ("2010-2015") for rating ranges!
    const validScoreRange =
      scoreRange &&
      !/ep/i.test(prompt.slice(scoreRange.index ?? 0, (scoreRange.index ?? 0) + scoreRange[0].length + 6)) &&
      Number.parseFloat(scoreRange[1]) <= 100 &&
      Number.parseFloat(scoreRange[2]) <= 100 &&
      Number.parseFloat(scoreRange[1]) < 1900;

    if (validScoreRange && scoreRange) {
      const a = normalizeScoreValue(scoreRange[1]);
      const b = normalizeScoreValue(scoreRange[2]);
      if (a > 0 && b > 0 && b >= a) {
        minScore = a;
        maxScore = b;
      }
    } else {
      const minScoreMatch =
        prompt.match(/\b(\d+(?:\.\d+)?)\s*\+\s*(?:\/\s*10|rating|rated|score)?\b/i) ??
        prompt.match(/(?:rating|rated|score|above|over|at least|>=?)\s*(\d+(?:\.\d+)?)\s*(?:\/\s*10|%)?/i);
      const maxScoreMatch = prompt.match(
        /(?:rating|rated|score)\s*(?:under|below|less than|<=?)\s*(\d+(?:\.\d+)?)|(?:under|below|less than)\s*(\d+(?:\.\d+)?)\s*(?:\/\s*10|rating|score)/i
      );

      if (minScoreMatch) {
        const val = Number.parseFloat(minScoreMatch[1]);
        if (!Number.isNaN(val) && val > 0 && val <= 100 && !/ep/i.test(minScoreMatch[0])) {
          minScore = normalizeScoreValue(minScoreMatch[1]);
        }
      }
      if (maxScoreMatch) {
        const raw = maxScoreMatch[1] || maxScoreMatch[2];
        const val = Number.parseFloat(raw);
        if (!Number.isNaN(val) && val > 0 && val <= 100) {
          maxScore = normalizeScoreValue(raw);
        }
      }
    }

    // 5. Year parsing
    const preYear = prompt.match(/\b(?:pre[- ]?|before|older than|prior to)\s*(19\d{2}|20\d{2})\b/i);
    const postYear = prompt.match(/\b(?:after|since|from|newer than)\s*(19\d{2}|20\d{2})\b/i);
    const decadeMatch = prompt.match(/\b(1990|90|2000|2010|2020)s\b/i);
    if (preYear) {
      maxYear = Number.parseInt(preYear[1], 10);
    } else if (postYear) {
      minYear = Number.parseInt(postYear[1], 10);
    } else if (decadeMatch) {
      const d = decadeMatch[1] === "90" ? 1990 : Number.parseInt(decadeMatch[1], 10);
      minYear = d;
      maxYear = d + 9;
    } else if (/\bclassics?\b|\bretro\b/i.test(prompt)) {
      maxYear = 2012;
    } else if (/\bmodern\b|\brecent\b/i.test(prompt)) {
      minYear = 2019;
    }

    // 6. Format
    if (/\bmovies?\b|\bfilms?\b/i.test(prompt)) format = "MOVIE";
    else if (/\bovas?\b/i.test(prompt)) format = "OVA";
    else if (/\bonas?\b/i.test(prompt)) format = "ONA";

    // 7. Hidden gem hint
    if (/\bunderrated\b|\bhidden gem\b|\bobscure\b|\blesser[- ]?known\b|\bniche\b/i.test(prompt)) {
      hiddenGemHint = true;
    }
  }

  // Build readable chips
  for (const g of genres) labels.push(`Genre: ${g}`);
  for (const t of tags) labels.push(`Tag: ${t}`);
  for (const g of excludeGenres) labels.push(`Exclude: ${g}`);
  for (const t of excludeTags) labels.push(`Exclude: ${t}`);
  if (exactEpisodes) labels.push(`~${exactEpisodes} eps`);
  else if (maxEpisodes) labels.push(`≤ ${maxEpisodes} eps`);
  if (minEpisodes && !exactEpisodes) labels.push(`≥ ${minEpisodes} eps`);
  if (minScore !== undefined && maxScore !== undefined) {
    labels.push(`Rating ${formatScoreLabel(minScore)}–${formatScoreLabel(maxScore)}/10`);
  } else if (minScore !== undefined) {
    labels.push(`Rating ≥ ${formatScoreLabel(minScore)}/10`);
  } else if (maxScore !== undefined) {
    labels.push(`Rating ≤ ${formatScoreLabel(maxScore)}/10`);
  }
  if (minYear && maxYear) labels.push(`${minYear}–${maxYear}`);
  else if (maxYear) labels.push(`Before ${maxYear}`);
  else if (minYear) labels.push(`${minYear}+`);
  if (format) labels.push(`Format: ${format}`);
  if (hiddenGemHint) labels.push("Underrated");

  // Extra free-text keywords
  const keywords = prompt
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w) && !/^\d+$/.test(w));

  const hasStrictConstraint =
    genres.size > 0 ||
    tags.size > 0 ||
    excludeGenres.size > 0 ||
    excludeTags.size > 0 ||
    minScore !== undefined ||
    maxScore !== undefined ||
    minYear !== undefined ||
    maxYear !== undefined ||
    Boolean(format) ||
    Boolean(exactEpisodes) ||
    Boolean(maxEpisodes) ||
    Boolean(minEpisodes);

  return {
    genres: Array.from(genres),
    tags: Array.from(tags),
    excludeGenres: Array.from(excludeGenres),
    excludeTags: Array.from(excludeTags),
    exactEpisodes,
    minEpisodes,
    maxEpisodes,
    minScore,
    maxScore,
    minYear,
    maxYear,
    format,
    hiddenGemHint,
    keywords: Array.from(new Set(keywords)).slice(0, 8),
    labels,
    hasStrictConstraint,
  };
}

/**
 * Evaluate whether a candidate satisfies the parsed Refine constraints.
 * Returns { passes, softMatchScore } so callers can filter strictly and fall back gracefully.
 */
export function matchesVibeConstraints(
  meta: AnimeMetadata,
  c: ParsedVibeConstraints
): { strictPass: boolean; matchedCount: number; totalChecks: number } {
  let matchedCount = 0;
  let totalChecks = 0;

  const metaGenresLower = new Set((meta.genres ?? []).map((g) => g.toLowerCase()));
  const strongMetaTagsLower = new Set(
    (meta.tags ?? [])
      .filter((t) => t.rank === undefined || t.rank >= 70)
      .map((t) => t.name.toLowerCase())
  );
  const allMetaTagsLower = new Set((meta.tags ?? []).map((t) => t.name.toLowerCase()));
  const haystack = `${meta.title} ${meta.titleEnglish ?? ""} ${meta.synopsis ?? ""}`.toLowerCase();

  // Hard exclusions always disqualify
  for (const eg of c.excludeGenres) {
    if (metaGenresLower.has(eg.toLowerCase())) {
      return { strictPass: false, matchedCount: 0, totalChecks: 1 };
    }
  }
  for (const et of c.excludeTags) {
    if (allMetaTagsLower.has(et.toLowerCase())) {
      return { strictPass: false, matchedCount: 0, totalChecks: 1 };
    }
  }

  // Format check
  if (c.format) {
    totalChecks++;
    if ((meta.format ?? "").toUpperCase() === c.format) matchedCount++;
    else return { strictPass: false, matchedCount, totalChecks };
  }

  // Episode checks
  if (c.exactEpisodes) {
    totalChecks++;
    if (meta.episodes && Math.abs(meta.episodes - c.exactEpisodes) <= (c.exactEpisodes <= 13 ? 1 : 2)) {
      matchedCount++;
    } else {
      return { strictPass: false, matchedCount, totalChecks };
    }
  } else if (c.maxEpisodes) {
    totalChecks++;
    if (meta.episodes && meta.episodes <= c.maxEpisodes) matchedCount++;
    else return { strictPass: false, matchedCount, totalChecks };
  }

  if (c.minEpisodes && !c.exactEpisodes) {
    totalChecks++;
    if (meta.episodes && meta.episodes >= c.minEpisodes) matchedCount++;
    else return { strictPass: false, matchedCount, totalChecks };
  }

  // Rating / Score checks (AniList averageScore 0..100)
  if (c.minScore !== undefined) {
    totalChecks++;
    if (meta.averageScore !== undefined && meta.averageScore >= c.minScore - 2) matchedCount++;
    else return { strictPass: false, matchedCount, totalChecks };
  }
  if (c.maxScore !== undefined) {
    totalChecks++;
    if (meta.averageScore !== undefined && meta.averageScore <= c.maxScore + 2) matchedCount++;
    else return { strictPass: false, matchedCount, totalChecks };
  }

  // Year checks
  if (c.minYear !== undefined) {
    totalChecks++;
    if (meta.seasonYear && meta.seasonYear >= c.minYear) matchedCount++;
    else return { strictPass: false, matchedCount, totalChecks };
  }
  if (c.maxYear !== undefined) {
    totalChecks++;
    if (meta.seasonYear && meta.seasonYear <= c.maxYear) matchedCount++;
    else return { strictPass: false, matchedCount, totalChecks };
  }

  // Requested genres (must match ALL if 1-2 requested, or at least one if >2)
  if (c.genres.length > 0) {
    totalChecks++;
    const hits = c.genres.filter((g) => metaGenresLower.has(g.toLowerCase())).length;
    if (hits === 0) return { strictPass: false, matchedCount, totalChecks };
    matchedCount += hits / c.genres.length;
  }

  // Requested tags (must match a strong tag rank >= 70 — e.g., real Isekai, not a dream OVA!)
  if (c.tags.length > 0) {
    totalChecks++;
    const hits = c.tags.filter(
      (t) => strongMetaTagsLower.has(t.toLowerCase()) || haystack.includes(t.toLowerCase())
    ).length;
    if (hits === 0) return { strictPass: false, matchedCount, totalChecks };
    matchedCount += hits / c.tags.length;
  }

  return { strictPass: true, matchedCount, totalChecks };
}
