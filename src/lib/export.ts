import { escapeCsvCell, escapeXml } from "./security";
import type { RecommendationItem } from "./types";

export function formatRecommendationsMarkdown(
  items: RecommendationItem[],
  summary?: string
): string {
  const lines: string[] = [
    "# Kura Anime Curation Results",
    "",
  ];
  if (summary) {
    lines.push(`> ${summary}`, "");
  }

  for (const item of items) {
    const baseSource = item.source === "PTW" ? "From Plan-to-Watch" : "New Discovery";
    const isSeq = item.isSequel || item.source === "SEQUEL";
    const badge = isSeq
      ? `${baseSource} · Sequel${item.sequelOf ? ` to ${item.sequelOf}` : ""}`
      : baseSource;
    lines.push(
      `## ${item.title}${item.year ? ` (${item.year})` : ""} — ${item.matchScore}% Match`,
      `- **Source:** ${badge}`,
      `- **Studio:** ${item.studio}${item.episodes ? ` · ${item.episodes} eps` : ""}`,
      ...(item.staffBadge ? [`- **Staff Highlight:** ${item.staffBadge}`] : []),
      `- **Why It Fits Your Taste:** ${item.whyItFits}`,
      `- **Potential Caveat:** ${item.potentialCaveat}`,
      ...(item.siteUrl || item.malUrl ? [`- **Links:** ${item.malUrl ?? item.siteUrl}`] : []),
      ""
    );
  }
  return lines.join("\n");
}

export function formatRecommendationsCsv(items: RecommendationItem[]): string {
  const headers = [
    "Title",
    "Source",
    "Match Score",
    "Year",
    "Episodes",
    "Studio",
    "Staff Badge",
    "Genres",
    "Why It Fits",
    "Potential Caveat",
    "MAL ID",
    "AniList ID",
    "URL",
  ];
  const rows = items.map((item) => {
    const baseSource = item.source === "PTW" ? "From Your PTW" : "New Discovery";
    const isSeq = item.isSequel || item.source === "SEQUEL";
    const sourceLabel = isSeq
      ? `${baseSource} (Sequel${item.sequelOf ? ` to ${item.sequelOf}` : ""})`
      : baseSource;
    return [
      item.title,
      sourceLabel,
      item.matchScore,
      item.year ?? "",
      item.episodes ?? "",
      item.studio,
      item.staffBadge ?? "",
      item.genres.join("; "),
      item.whyItFits,
      item.potentialCaveat,
      item.malId ?? "",
      item.anilistId ?? "",
      item.malUrl ?? item.siteUrl ?? "",
    ]
      .map(escapeCsvCell)
      .join(",");
  });
  return [headers.join(","), ...rows].join("\n");
}

export function formatRecommendationsMalXml(items: RecommendationItem[]): string {
  const body = items
    .map((item) => {
      const note = `Kura Match ${item.matchScore}% — ${item.whyItFits}`;
      return [
        "  <anime>",
        `    <series_animedb_id>${escapeXml(item.malId ?? 0)}</series_animedb_id>`,
        `    <series_title>${escapeXml(item.title)}</series_title>`,
        `    <series_type>${escapeXml(item.format ?? "TV")}</series_type>`,
        `    <series_episodes>${escapeXml(item.episodes ?? 0)}</series_episodes>`,
        `    <my_watched_episodes>0</my_watched_episodes>`,
        `    <my_start_date>0000-00-00</my_start_date>`,
        `    <my_finish_date>0000-00-00</my_finish_date>`,
        `    <my_score>0</my_score>`,
        `    <my_status>Plan to Watch</my_status>`,
        `    <my_tags>${escapeXml(item.sharedSignals.slice(0, 4).join(", "))}</my_tags>`,
        `    <my_comments>${escapeXml(note.slice(0, 400))}</my_comments>`,
        `    <update_on_import>1</update_on_import>`,
        "  </anime>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8" ?>',
    "<myanimelist>",
    "  <myinfo>",
    "    <user_export_type>1</user_export_type>",
    "  </myinfo>",
    body,
    "</myanimelist>",
  ].join("\n");
}

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
