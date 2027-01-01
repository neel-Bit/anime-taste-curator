"use client";

import { useId } from "react";
import {
  AlertTriangle,
  Bookmark,
  Clapperboard,
  Compass,
  ExternalLink,
  FastForward,
  Sparkles,
  X,
} from "lucide-react";
import { PosterArtwork } from "./PosterArtwork";
import { useNativeDialog } from "./useNativeDialog";
import type { RecommendationItem } from "@/lib/types";

interface AnimeDetailDialogProps {
  item: RecommendationItem | null;
  onClose: () => void;
}

export function AnimeDetailDialog({ item, onClose }: AnimeDetailDialogProps) {
  const dialogRef = useNativeDialog(Boolean(item), onClose);
  const titleId = useId();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="kura-dialog"
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {item && (
        <>
          <div className="flex items-start justify-between gap-4 border-b border-border-muted px-6 py-4">
            <div className="min-w-0">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    item.source === "PTW"
                      ? "border-amber-accent/30 bg-amber-accent/10 text-amber-accent"
                      : "border-indigo-accent/30 bg-indigo-accent/10 text-indigo-accent"
                  }`}
                >
                  {item.source === "PTW" ? (
                    <Bookmark className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Compass className="h-3 w-3" aria-hidden="true" />
                  )}
                  {item.source === "PTW" ? "From Your PTW" : "New Discovery"}
                </span>
                {(item.isSequel || item.source === "SEQUEL") && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#E892B5]/45 bg-[#E892B5]/14 px-2.5 py-0.5 text-[11px] font-medium text-[#F2A6C4]">
                    <FastForward className="h-3 w-3" aria-hidden="true" />
                    Sequel
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sage-accent">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {item.matchScore}% match
                </span>
              </div>
              <h1 id={titleId} className="font-display text-xl font-semibold text-ink-primary">
                {item.title}
              </h1>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close anime details"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-muted text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {/* Hero row */}
            <div className="flex flex-col gap-5 sm:flex-row">
              <div className="w-36 shrink-0 self-start sm:w-40">
                <PosterArtwork
                  src={item.coverImage}
                  title={item.title}
                  studio={item.studio}
                  year={item.year}
                />
              </div>

              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs text-ink-secondary">
                  <span>{item.studio}</span>
                  {item.year && <span>{item.year}</span>}
                  {item.format && <span>{item.format}</span>}
                  {item.episodes && <span>{item.episodes} episodes</span>}
                  {item.averageScore && <span>Avg {item.averageScore}%</span>}
                  {item.popularityRank && <span>Popularity #{item.popularityRank}</span>}
                </div>

                {(item.isSequel || item.source === "SEQUEL") && item.sequelOf && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E892B5]/35 bg-[#E892B5]/10 px-3 py-1 text-xs font-medium text-[#F2A6C4]">
                    <FastForward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Sequel to {item.sequelOf}
                    {item.sequelPrequelScore ? ` (${item.sequelPrequelScore}/10)` : ""}
                  </div>
                )}

                {item.staffBadge && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-accent/30 bg-indigo-accent/10 px-3 py-1 text-xs font-medium text-indigo-accent">
                    <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.staffBadge}
                  </div>
                )}

                {item.synopsis && (
                  <p className="text-sm leading-relaxed text-ink-primary/90">
                    {item.synopsis}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {[...item.genres, ...item.tags].slice(0, 8).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-border-muted bg-canvas px-2 py-0.5 text-[11px] text-ink-secondary"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Reasoning Blocks */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-indigo-accent/25 bg-indigo-accent/8 p-4">
                <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-indigo-accent">
                  Why It Fits Your Taste
                </p>
                <p className="text-sm leading-relaxed text-ink-primary">
                  {item.whyItFits}
                </p>
              </div>
              <div className="rounded-xl border border-amber-accent/25 bg-amber-accent/8 p-4">
                <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-accent">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Potential Caveat
                </p>
                <p className="text-sm leading-relaxed text-ink-primary/90">
                  {item.potentialCaveat}
                </p>
              </div>
            </div>

            {/* Key Staff Credits */}
            {item.staff.length > 0 && (
              <div>
                <h2 className="mb-2 font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
                  Key Staff Credits
                </h2>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {item.staff.map((person, i) => (
                    <li
                      key={`${person.name}-${i}`}
                      className="flex items-center justify-between rounded-xl border border-border-muted bg-canvas/70 px-3.5 py-2 text-xs"
                    >
                      <span className="font-medium text-ink-primary">{person.name}</span>
                      <span className="text-ink-secondary">{person.role}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Embedded YouTube Trailer */}
            {item.trailer?.site === "youtube" && item.trailer.id && (
              <div>
                <h2 className="mb-2 font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
                  Official Trailer
                </h2>
                <div className="aspect-video w-full overflow-hidden rounded-xl border border-border-muted bg-canvas">
                  <iframe
                    title={`Official trailer for ${item.title}`}
                    src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                      item.trailer.id
                    )}`}
                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full"
                    loading="lazy"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-muted px-6 py-4">
            <div className="flex flex-wrap gap-2">
              {item.siteUrl && (
                <a
                  href={item.siteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-muted bg-canvas px-3.5 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60"
                >
                  AniList
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              {item.malUrl && (
                <a
                  href={item.malUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-muted bg-canvas px-3.5 text-xs font-medium text-ink-primary transition-colors hover:border-amber-accent/60"
                >
                  MyAnimeList
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-xl bg-surface-elevated px-4 text-xs font-medium text-ink-primary transition-colors hover:bg-border-muted"
            >
              Close
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
