import { deduplicateEntries, makeEntryKey, normalizeStatus, parseScore } from "./normalize";
import type { AnimeEntry } from "./types";

function getXmlText(parent: Element, tagName: string): string {
  const el = parent.getElementsByTagName(tagName)[0];
  return el?.textContent?.trim() ?? "";
}

function parseDateToUnix(dateStr: string): number | undefined {
  if (!dateStr || dateStr === "0000-00-00") return undefined;
  const parsed = Date.parse(dateStr);
  if (Number.isNaN(parsed)) return undefined;
  return Math.floor(parsed / 1000);
}

/**
 * Parse a MyAnimeList XML export string into normalized AnimeEntry records.
 */
export function parseMalXml(xmlText: string): AnimeEntry[] {
  if (typeof DOMParser === "undefined") {
    throw new Error("XML parsing requires a browser environment.");
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");
  const parseError = doc.querySelector("parsererror");
  if (parseError) {
    throw new Error("Invalid XML format. Please upload a valid MyAnimeList export (.xml or .xml.gz).");
  }

  const nodes = Array.from(doc.getElementsByTagName("anime"));
  if (nodes.length === 0) {
    throw new Error("No <anime> entries found in the XML file.");
  }

  const entries: AnimeEntry[] = nodes.map((node, index) => {
    const malIdRaw = getXmlText(node, "series_animedb_id");
    const malId = malIdRaw ? Number.parseInt(malIdRaw, 10) : undefined;
    const title = getXmlText(node, "series_title");
    const status = normalizeStatus(getXmlText(node, "my_status"));
    const score = parseScore(getXmlText(node, "my_score"));
    const watchedRaw = getXmlText(node, "my_watched_episodes");
    const totalRaw = getXmlText(node, "series_episodes");
    const finishDate = getXmlText(node, "my_finish_date");
    const lastUpdatedRaw = getXmlText(node, "my_last_updated");
    const tagsRaw = getXmlText(node, "my_tags");
    const comments = getXmlText(node, "my_comments");

    const tags = tagsRaw
      ? tagsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const lastUpdatedNum = lastUpdatedRaw && /^\d+$/.test(lastUpdatedRaw)
      ? Number.parseInt(lastUpdatedRaw, 10)
      : parseDateToUnix(lastUpdatedRaw) ?? parseDateToUnix(finishDate);

    const isFavorite =
      score >= 9 ||
      tags.some((t) => /fav|masterpiece|10\/10|essential|goat/i.test(t));

    return {
      key: makeEntryKey({ malId: Number.isNaN(malId ?? NaN) ? undefined : malId, title, index }),
      malId: malId && !Number.isNaN(malId) ? malId : undefined,
      title,
      status,
      score,
      episodesWatched: watchedRaw ? Number.parseInt(watchedRaw, 10) || 0 : undefined,
      totalEpisodes: totalRaw ? Number.parseInt(totalRaw, 10) || null : null,
      finishDate: finishDate && finishDate !== "0000-00-00" ? finishDate : undefined,
      updatedAt: lastUpdatedNum,
      tags,
      notes: comments || tags.join(", ") || undefined,
      appealNote: tags.slice(0, 3).join(", ") || undefined,
      isFavorite,
    };
  });

  return deduplicateEntries(entries);
}

/**
 * Decompress a .xml.gz ArrayBuffer in-browser via DecompressionStream and parse it.
 */
export async function parseMalFile(file: File): Promise<AnimeEntry[]> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".gz") || lower.endsWith(".gzip")) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error(
        "Your browser does not support in-browser .gz decompression. Please extract the .xml file and upload it directly."
      );
    }
    const stream = file.stream().pipeThrough(new DecompressionStream("gzip"));
    const xmlText = await new Response(stream).text();
    return parseMalXml(xmlText);
  }

  if (lower.endsWith(".xml")) {
    const text = await file.text();
    return parseMalXml(text);
  }

  if (lower.endsWith(".csv") || lower.endsWith(".tsv") || lower.endsWith(".txt")) {
    const text = await file.text();
    if (lower.endsWith(".txt")) return parsePlainTextList(text);
    return parseDelimitedList(text, lower.endsWith(".tsv") ? "\t" : undefined);
  }

  throw new Error("Unsupported file type. Upload a .xml, .xml.gz, .csv, .tsv, or .txt file.");
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Auto-detect CSV/TSV columns (title, status, score, notes, mal_id, finish_date) and parse entries.
 */
export function parseDelimitedList(text: string, forcedDelimiter?: string): AnimeEntry[] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error("The CSV/TSV file is empty.");
  }

  const headerLine = lines[0];
  const tabCount = (headerLine.match(/\t/g) || []).length;
  const commaCount = (headerLine.match(/,/g) || []).length;
  const semiCount = (headerLine.match(/;/g) || []).length;
  const delimiter =
    forcedDelimiter ??
    (tabCount >= commaCount && tabCount >= semiCount && tabCount > 0
      ? "\t"
      : semiCount > commaCount
      ? ";"
      : ",");

  const headers = splitDelimitedLine(headerLine, delimiter).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]+/g, "_")
  );

  const findIdx = (patterns: RegExp[]) =>
    headers.findIndex((h) => patterns.some((p) => p.test(h)));

  const titleIdx = findIdx([/^title$/, /anime.*title/, /series.*title/, /name/]);
  const statusIdx = findIdx([/status/, /state/, /progress/]);
  const scoreIdx = findIdx([/score/, /rating/, /grade/]);
  const notesIdx = findIdx([/note/, /comment/, /tag/, /appeal/, /review/, /reason/]);
  const malIdIdx = findIdx([/mal.*id/, /animedb.*id/]);
  const alIdIdx = findIdx([/anilist.*id/]);
  const dateIdx = findIdx([/finish/, /updated/, /date/]);

  const hasHeader = titleIdx !== -1 || statusIdx !== -1 || scoreIdx !== -1;
  const dataLines = hasHeader ? lines.slice(1) : lines;
  const resolvedTitleIdx = titleIdx !== -1 ? titleIdx : 0;

  const entries: AnimeEntry[] = [];
  dataLines.forEach((line, index) => {
    const cols = splitDelimitedLine(line, delimiter);
    const title = cols[resolvedTitleIdx]?.trim() ?? "";
    if (!title) return;

    const score = scoreIdx !== -1 ? parseScore(cols[scoreIdx]) : 0;
    const status =
      statusIdx !== -1
        ? normalizeStatus(cols[statusIdx])
        : score > 0
        ? "COMPLETED"
        : "PLAN_TO_WATCH";
    const notes = notesIdx !== -1 ? cols[notesIdx]?.trim() || undefined : undefined;
    const malIdRaw = malIdIdx !== -1 ? Number.parseInt(cols[malIdIdx] || "", 10) : NaN;
    const alIdRaw = alIdIdx !== -1 ? Number.parseInt(cols[alIdIdx] || "", 10) : NaN;
    const dateStr = dateIdx !== -1 ? cols[dateIdx]?.trim() : undefined;

    entries.push({
      key: makeEntryKey({
        malId: !Number.isNaN(malIdRaw) ? malIdRaw : undefined,
        anilistId: !Number.isNaN(alIdRaw) ? alIdRaw : undefined,
        title,
        index,
      }),
      malId: !Number.isNaN(malIdRaw) ? malIdRaw : undefined,
      anilistId: !Number.isNaN(alIdRaw) ? alIdRaw : undefined,
      title,
      status,
      score,
      notes,
      appealNote: notes,
      tags: notes ? notes.split(/[;,]/).map((s) => s.trim()).filter(Boolean) : undefined,
      finishDate: dateStr,
      updatedAt: dateStr ? parseDateToUnix(dateStr) : undefined,
      isFavorite: score >= 9,
    });
  });

  if (entries.length === 0) {
    throw new Error("Could not extract any anime titles from the file.");
  }

  return deduplicateEntries(entries);
}

/**
 * Parse plain-text paste lists with optional inline annotations:
 *   Monster - 10/10 [slow burn, psychological thriller]
 *   Mushishi (9) - atmospheric, episodic
 *   Dropped: Sword Art Online - 4/10
 *   Odd Taxi
 */
export function parsePlainTextList(text: string): AnimeEntry[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\d.)]+\s*/, "").trim())
    .filter((l) => l && !l.startsWith("#"));

  if (lines.length === 0) {
    throw new Error("Paste at least one anime title.");
  }

  let currentSectionStatus: AnimeEntry["status"] | null = null;
  const entries: AnimeEntry[] = [];

  lines.forEach((rawLine, index) => {
    // Detect section headers like "Favorites:", "Dropped:", "Plan to Watch:"
    const headerMatch = rawLine.match(
      /^(favorites?|liked|completed|watched|watching|dropped|disliked|on[\s-]?hold|plan[\s-]?to[\s-]?watch|ptw)\s*:$/i
    );
    if (headerMatch) {
      const h = headerMatch[1].toLowerCase();
      if (/drop|dislike/.test(h)) currentSectionStatus = "DROPPED";
      else if (/ptw|plan/.test(h)) currentSectionStatus = "PLAN_TO_WATCH";
      else if (/watching/.test(h)) currentSectionStatus = "WATCHING";
      else if (/hold/.test(h)) currentSectionStatus = "ON_HOLD";
      else currentSectionStatus = "COMPLETED";
      return;
    }

    let line = rawLine;
    let statusOverride: AnimeEntry["status"] | null = null;

    const prefixMatch = line.match(/^(dropped|ptw|plan to watch|watching|on[\s-]?hold|completed|favorite|fav)\s*:\s*/i);
    if (prefixMatch) {
      const p = prefixMatch[1].toLowerCase();
      if (/drop/.test(p)) statusOverride = "DROPPED";
      else if (/ptw|plan/.test(p)) statusOverride = "PLAN_TO_WATCH";
      else if (/watching/.test(p)) statusOverride = "WATCHING";
      else if (/hold/.test(p)) statusOverride = "ON_HOLD";
      else statusOverride = "COMPLETED";
      line = line.slice(prefixMatch[0].length).trim();
    }

    // Extract bracketed note [...]
    let notes = "";
    const bracketMatch = line.match(/\[([^\]]+)\]/);
    if (bracketMatch) {
      notes = bracketMatch[1].trim();
      line = line.replace(bracketMatch[0], "").trim();
    }

    // Extract score like "9/10", "8.5/10", "- 9", "(9/10)", "(9)"
    let score = 0;
    const scoreSlash = line.match(/(?:[-–—|,(]\s*)?(\d+(?:\.\d+)?)\s*\/\s*10\)?/);
    if (scoreSlash) {
      score = parseScore(scoreSlash[1]);
      line = line.replace(scoreSlash[0], " ").trim();
    } else {
      const trailingScore = line.match(/\s[-–—|]\s*(\d+(?:\.\d+)?)\s*$/);
      if (trailingScore) {
        const val = Number.parseFloat(trailingScore[1]);
        if (val >= 1 && val <= 10) {
          score = val;
          line = line.slice(0, trailingScore.index).trim();
        }
      }
    }

    // Clean trailing separators
    const title = line.replace(/[-–—|,\s]+$/, "").trim();
    if (!title) return;

    const status: AnimeEntry["status"] =
      statusOverride ??
      currentSectionStatus ??
      (score > 0 ? "COMPLETED" : "PLAN_TO_WATCH");

    const tags = notes
      ? notes
          .split(/[,;]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : undefined;

    entries.push({
      key: makeEntryKey({ title, index }),
      title,
      status,
      score,
      notes: notes || undefined,
      appealNote: notes || undefined,
      tags,
      isFavorite: score >= 9 || /fav/i.test(rawLine),
    });
  });

  if (entries.length === 0) {
    throw new Error("Could not parse any valid anime titles from the pasted text.");
  }

  return deduplicateEntries(entries);
}
