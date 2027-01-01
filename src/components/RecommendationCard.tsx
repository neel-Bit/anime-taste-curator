"use client";

import { motion } from "framer-motion";
import { Bookmark, Compass, FastForward, Play } from "lucide-react";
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
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      whileHover={{ y: -2 }}
      transition={{ delay: Math.min(index * 0.03, 0.2), duration: 0.22 }}
      className="kura-card group flex flex-col gap-3.5 rounded-2xl border border-border-muted bg-surface/90 p-4 transition-colors hover:border-border-strong sm:p-5"
    >
      {/* Top Row: Poster + Title & Meta */}
      <div className="flex gap-4">
        <button
          type="button"
          onClick={() => onInspect(item)}
          aria-label={`Open details for ${item.title}`}
          className="relative w-20 shrink-0 overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-indigo-accent sm:w-24"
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
              className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-canvas/85 text-ink-primary backdrop-blur-sm"
              aria-hidden="true"
            >
              <Play className="h-2.5 w-2.5 translate-x-[0.5px] fill-current" />
            </span>
          )}
        </button>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Source + optional Sequel pill + Match % */}
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  isPtw
                    ? "bg-amber-accent/12 text-amber-accent"
                    : "bg-indigo-accent/12 text-indigo-accent"
                }`}
              >
                {isPtw ? (
                  <Bookmark className="h-2.5 w-2.5" aria-hidden="true" />
                ) : (
                  <Compass className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                {isPtw ? "PTW" : "New"}
              </span>

              {isSequel && (
                <span
                  title={item.sequelOf ? `Sequel to ${item.sequelOf}` : "Sequel"}
                  className="inline-flex items-center gap-1 rounded-full bg-[#E892B5]/15 px-2 py-0.5 text-[11px] font-medium text-[#F2A6C4]"
                >
                  <FastForward className="h-2.5 w-2.5" aria-hidden="true" />
                  Sequel
                </span>
              )}
            </div>

            <span className="font-mono text-xs font-semibold text-sage-accent">
              {item.matchScore}%
            </span>
          </div>

          <h3 className="line-clamp-2 font-display text-base font-semibold leading-snug text-ink-primary">
            <button
              type="button"
              onClick={() => onInspect(item)}
              className="text-left transition-colors hover:text-indigo-accent"
            >
              {item.title}
            </button>
          </h3>

          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[11px] text-ink-secondary">
            <span>{item.studio}</span>
            {item.year && <span>· {item.year}</span>}
            {item.episodes && <span>· {item.episodes} ep</span>}
            {item.averageScore && (
              <span className="text-amber-accent/90">
                · {(item.averageScore / 10).toFixed(1)}
              </span>
            )}
          </p>

          {(isSequel && item.sequelOf) ? (
            <p className="mt-1.5 truncate text-[11px] text-[#F2A6C4]">
              Continues {item.sequelOf}
              {item.sequelPrequelScore ? ` (${item.sequelPrequelScore}/10)` : ""}
            </p>
          ) : item.staffBadge ? (
            <p className="mt-1.5 truncate text-[11px] text-indigo-accent">
              {item.staffBadge}
            </p>
          ) : null}
        </div>
      </div>

      {/* Crisp Editorial Copy */}
      <p className="line-clamp-3 text-[13px] leading-relaxed text-ink-primary/90">
        {item.whyItFits}
      </p>

      <p className="border-l-2 border-amber-accent/50 pl-3 text-xs leading-relaxed text-ink-secondary">
        {item.potentialCaveat}
      </p>

      {/* Quiet Footer */}
      <div className="mt-auto flex items-center justify-between gap-2 pt-0.5">
        <span className="truncate text-[11px] text-ink-secondary">
          {item.genres.slice(0, 3).join(" · ")}
        </span>

        <button
          type="button"
          onClick={() => onInspect(item)}
          className="shrink-0 text-xs font-medium text-indigo-accent transition-opacity hover:opacity-80"
        >
          {item.trailer?.id ? "Details & Trailer →" : "Details →"}
        </button>
      </div>
    </motion.article>
  );
}
