"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Clapperboard,
  ExternalLink,
  FastForward,
  Play,
  Star,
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
  const [hovered, setHovered] = useState(false);
  const isPtw = item.source === "PTW";
  const isSequel = Boolean(item.isSequel || item.source === "SEQUEL");
  const dotColor = isSequel
    ? "bg-[#F472B6]"
    : isPtw
    ? "bg-[#FBBF24]"
    : "bg-red-500";

  // Flip popover side so right-column cards never clip off the viewport edge
  const flipLeftLg = index % 4 >= 2;
  const externalUrl = item.malUrl || item.siteUrl;
  const externalLabel = item.malUrl ? "MAL" : "AniList";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ delay: Math.min(index * 0.025, 0.2), duration: 0.2 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setHovered(false);
        }
      }}
      className={`kura-card group relative flex flex-col ${hovered ? "z-30" : "z-0"}`}
    >
      <button
        type="button"
        onClick={() => onInspect(item)}
        aria-label={`Open details for ${item.title}`}
        className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-white/[0.08] bg-zinc-950 text-left transition-all duration-200 group-hover:-translate-y-1 group-hover:border-red-500/60 group-hover:shadow-[0_14px_34px_-12px_rgba(239,68,68,0.45)] focus-visible:outline-2 focus-visible:outline-red-500"
      >
        <PosterArtwork
          src={item.coverImage}
          title={item.title}
          studio={item.studio}
          year={item.year}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {/* Hover dim + centered circular crimson Play/Inspect button */}
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover:bg-black/45"
          aria-hidden="true"
        >
          <span className="flex h-11 w-11 scale-75 items-center justify-center rounded-full bg-red-600 text-white opacity-0 shadow-lg transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
            <Play className="h-4.5 w-4.5 translate-x-[1px] fill-current" />
          </span>
        </div>

        {/* Top-left rating + match badge */}
        <div className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded bg-black/85 px-1.5 py-0.5 font-mono text-[10px] font-bold backdrop-blur-sm ring-1 ring-white/10">
          {item.averageScore !== undefined && (
            <span className="inline-flex items-center gap-0.5 text-[#FBBF24]">
              <Star className="h-2.5 w-2.5 fill-[#FBBF24]" aria-hidden="true" />
              {(item.averageScore / 10).toFixed(1)}
            </span>
          )}
          {item.averageScore !== undefined && <span className="text-white/25">|</span>}
          <span className="text-red-400">{item.matchScore}%</span>
        </div>

        {/* Top-right Sequel tag when applicable */}
        {isSequel && (
          <span
            title={item.sequelOf ? `Sequel to ${item.sequelOf}` : "Sequel"}
            className="absolute right-2 top-2 z-10 inline-flex items-center gap-0.5 rounded border border-[#F472B6]/45 bg-black/85 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#F472B6] backdrop-blur-sm"
          >
            <FastForward className="h-2.5 w-2.5" aria-hidden="true" />
            Seq
          </span>
        )}

        {/* Bottom episode/source strip inside poster */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-1 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-2 pb-2 pt-6 font-mono text-[10px] text-zinc-200">
          <span className="truncate">
            {item.format ?? "TV"}
            {item.episodes ? ` · ${item.episodes} ep` : ""}
          </span>
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
              isPtw
                ? "bg-[#FBBF24]/20 text-[#FBBF24]"
                : "bg-red-500/25 text-red-400"
            }`}
          >
            {isPtw ? "PTW" : "New"}
          </span>
        </div>
      </button>

      {/* Clean below-poster title + meta */}
      <div className="mt-2 space-y-0.5 px-0.5">
        <div className="flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} aria-hidden="true" />
          <h3 className="truncate text-[13px] font-semibold text-white">
            <button
              type="button"
              onClick={() => onInspect(item)}
              className="w-full truncate text-left transition-colors hover:text-red-400"
            >
              {item.title}
            </button>
          </h3>
        </div>
        <p className="truncate pl-3 font-mono text-[11px] text-zinc-400">
          {isSequel && item.sequelOf ? (
            <span className="text-[#F472B6]">Sequel · {item.sequelOf}</span>
          ) : (
            <>
              {item.studio}
              {item.year ? ` · ${item.year}` : ""}
            </>
          )}
        </p>
      </div>

      {/* Floating Hover Details Popover (desktop md+) */}
      {hovered && (
        <div
          role="tooltip"
          className={`pointer-events-auto absolute top-0 z-40 hidden w-72 rounded-xl border border-red-500/40 bg-[#0B0B0E]/97 p-4 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.95),0_0_24px_-10px_rgba(239,68,68,0.45)] backdrop-blur-xl md:block lg:w-80 ${
            flipLeftLg
              ? "right-[calc(100%+10px)]"
              : "left-[calc(100%+10px)]"
          }`}
        >
          {/* Invisible hover bridge so cursor can move cleanly into popover */}
          <span
            aria-hidden="true"
            className={`absolute inset-y-0 w-3 ${flipLeftLg ? "-right-3" : "-left-3"}`}
          />

          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-display text-sm font-bold leading-snug text-white">
                {item.title}
              </h4>
              <span className="shrink-0 rounded bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                {item.matchScore}%
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] text-zinc-400">
              {item.averageScore !== undefined && (
                <span className="inline-flex items-center gap-0.5 font-bold text-[#FBBF24]">
                  <Star className="h-2.5 w-2.5 fill-[#FBBF24]" aria-hidden="true" />
                  {(item.averageScore / 10).toFixed(1)}/10
                </span>
              )}
              <span>{item.studio}</span>
              {item.year && <span>· {item.year}</span>}
              {item.format && <span>· {item.format}</span>}
              {item.episodes && <span>· {item.episodes} ep</span>}
            </div>

            {isSequel && item.sequelOf && (
              <p className="inline-flex max-w-full items-center gap-1 rounded border border-[#F472B6]/35 bg-[#F472B6]/10 px-2 py-0.5 text-[10px] font-medium text-[#F472B6]">
                <FastForward className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Sequel to {item.sequelOf}
                  {item.sequelPrequelScore ? ` (${item.sequelPrequelScore}/10)` : ""}
                </span>
              </p>
            )}

            {item.staffBadge && (
              <p className="flex items-center gap-1 text-[10px] font-medium text-red-400">
                <Clapperboard className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.staffBadge}</span>
              </p>
            )}

            <p className="line-clamp-3 text-xs leading-relaxed text-zinc-200">
              {item.whyItFits}
            </p>

            <p className="flex items-start gap-1.5 border-l-2 border-red-500/60 pl-2 text-[11px] leading-snug text-zinc-400">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-red-400" aria-hidden="true" />
              <span className="line-clamp-2">{item.potentialCaveat}</span>
            </p>

            {item.genres.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {item.genres.slice(0, 4).map((g) => (
                  <span
                    key={g}
                    className="rounded border border-white/10 bg-black px-1.5 py-0.5 text-[10px] text-zinc-300"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between border-t border-white/[0.08] pt-2 text-[10px]">
              <span className="text-zinc-500">Click card for trailer & full details</span>
              {externalUrl && (
                <a
                  href={externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 font-mono font-bold text-red-400 hover:text-red-300"
                >
                  {externalLabel}
                  <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </motion.article>
  );
}
