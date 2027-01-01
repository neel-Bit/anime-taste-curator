"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bookmark,
  Clapperboard,
  Compass,
  FastForward,
  Play,
  Sparkles,
} from "lucide-react";
import { PosterArtwork } from "./PosterArtwork";
import type { RecommendationItem } from "@/lib/types";

interface RecommendationCardProps {
  item: RecommendationItem;
  index: number;
  onInspect: (item: RecommendationItem) => void;
}

export function RecommendationCard({
  item,
  index,
  onInspect,
}: RecommendationCardProps) {
  const isPtw = item.source === "PTW";
  const isSequel = Boolean(item.isSequel || item.source === "SEQUEL");

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10, scale: 0.98 }}
      whileHover={{ y: -3 }}
      transition={{ delay: Math.min(index * 0.045, 0.3), type: "spring", stiffness: 280, damping: 26 }}
      className={`kura-card group flex flex-col overflow-hidden rounded-2xl border bg-surface transition-colors hover:border-border-strong ${
        isSequel ? "border-[#E892B5]/35" : "border-border-muted"
      }`}
    >
      {/* Top Row: Poster + Meta */}
      <div className="flex gap-4 p-4 sm:p-5">
        <button
          type="button"
          onClick={() => onInspect(item)}
          aria-label={`Open details for ${item.title}`}
          className="relative w-24 shrink-0 overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-indigo-accent sm:w-28"
        >
          <PosterArtwork
            src={item.coverImage}
            title={item.title}
            studio={item.studio}
            year={item.year}
            className="h-full w-full"
          />
          {item.trailer?.id && (
            <span
              className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-canvas/85 text-ink-primary backdrop-blur-sm transition-transform group-hover:scale-105"
              aria-hidden="true"
            >
              <Play className="h-3 w-3 translate-x-[1px] fill-current" />
            </span>
          )}
        </button>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Source Tag + Sequel Tag + Match Score */}
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  isPtw
                    ? "border-amber-accent/30 bg-amber-accent/10 text-amber-accent"
                    : "border-indigo-accent/30 bg-indigo-accent/10 text-indigo-accent"
                }`}
              >
                {isPtw ? (
                  <Bookmark className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Compass className="h-3 w-3" aria-hidden="true" />
                )}
                {isPtw ? "From Your PTW" : "New Discovery"}
              </span>

              {isSequel && (
                <span
                  title={item.sequelOf ? `Sequel to ${item.sequelOf}` : "Sequel to another anime"}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E892B5]/45 bg-[#E892B5]/14 px-2.5 py-0.5 text-[11px] font-medium text-[#F2A6C4]"
                >
                  <FastForward className="h-3 w-3" aria-hidden="true" />
                  Sequel
                </span>
              )}
            </div>

            <span
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-sage-accent"
              title="Taste match score"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {item.matchScore}%
            </span>
          </div>

          {/* Title */}
          <h3 className="font-display text-base font-semibold leading-snug text-ink-primary sm:text-[17px]">
            <button
              type="button"
              onClick={() => onInspect(item)}
              className="text-left transition-colors hover:text-indigo-accent"
            >
              {item.title}
            </button>
          </h3>

          {/* Meta Line */}
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-ink-secondary">
            <span>{item.studio}</span>
            {item.year && <span aria-hidden="true">·</span>}
            {item.year && <span>{item.year}</span>}
            {item.episodes && <span aria-hidden="true">·</span>}
            {item.episodes && <span>{item.episodes} ep</span>}
            {item.averageScore && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-accent/90">
                  {(item.averageScore / 10).toFixed(1)}/10
                </span>
              </>
            )}
            {item.popularityRank && (
              <>
                <span aria-hidden="true">·</span>
                <span>#{item.popularityRank} pop</span>
              </>
            )}
          </p>

          {/* Sequel-of pill (when anime continues another title) */}
          {isSequel && item.sequelOf && (
            <div className="mt-2 inline-flex max-w-full items-center gap-1.5 self-start rounded-lg border border-[#E892B5]/35 bg-[#E892B5]/10 px-2.5 py-1 text-[11px] font-medium text-[#F2A6C4]">
              <FastForward className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Sequel to {item.sequelOf}
                {item.sequelPrequelScore ? ` (${item.sequelPrequelScore}/10)` : ""}
              </span>
            </div>
          )}

          {/* Key Staff Badge */}
          {item.staffBadge && (
            <div className="mt-2 inline-flex max-w-full items-center gap-1.5 self-start rounded-lg border border-indigo-accent/25 bg-indigo-accent/8 px-2.5 py-1 text-[11px] font-medium text-indigo-accent">
              <Clapperboard className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.staffBadge}</span>
            </div>
          )}

          {/* Subtle Match Meter */}
          <div className="mt-auto pt-3" aria-hidden="true">
            <div className="h-1 w-full overflow-hidden rounded-full bg-border-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-accent to-amber-accent transition-all duration-700"
                style={{ width: `${Math.min(100, Math.max(20, item.matchScore))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Editorial Body */}
      <div className="flex flex-1 flex-col gap-3 border-t border-border-muted/70 bg-canvas/35 px-4 py-4 sm:px-5">
        <div>
          <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-indigo-accent/90">
            Why It Fits Your Taste
          </p>
          <p className="text-[13px] leading-relaxed text-ink-primary/95">
            {item.whyItFits}
          </p>
        </div>

        <div className="rounded-xl border border-amber-accent/20 bg-amber-accent/6 px-3 py-2.5">
          <p className="mb-0.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-accent">
            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
            Potential Caveat
          </p>
          <p className="text-xs leading-relaxed text-ink-secondary">
            {item.potentialCaveat}
          </p>
        </div>

        {/* Footer Tags & Action */}
        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1.5 overflow-hidden">
            {item.genres.slice(0, 3).map((g) => (
              <span
                key={g}
                className="rounded-md border border-border-muted bg-surface px-2 py-0.5 text-[11px] text-ink-secondary"
              >
                {g}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onInspect(item)}
            className="shrink-0 rounded-lg border border-border-muted bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60 hover:text-indigo-accent"
          >
            {item.trailer?.id ? "Details & Trailer" : "Details"}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
