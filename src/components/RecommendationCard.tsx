"use client";

import { motion } from "framer-motion";
import { FastForward, Play, Star } from "lucide-react";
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
  const dotColor = isSequel
    ? "bg-[#F472B6]"
    : isPtw
    ? "bg-[#FBBF24]"
    : "bg-[#9AE61F]";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      whileHover={{ y: -4 }}
      transition={{ delay: Math.min(index * 0.025, 0.2), duration: 0.2 }}
      className="kura-card group flex flex-col"
    >
      <button
        type="button"
        onClick={() => onInspect(item)}
        aria-label={`Open details for ${item.title}`}
        className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-white/[0.08] bg-zinc-900 text-left focus-visible:outline-2 focus-visible:outline-[#9AE61F]"
      >
        <PosterArtwork
          src={item.coverImage}
          title={item.title}
          studio={item.studio}
          year={item.year}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {/* Hover dim + centered circular Play/Inspect button */}
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover:bg-black/45"
          aria-hidden="true"
        >
          <span className="flex h-11 w-11 scale-75 items-center justify-center rounded-full bg-[#9AE61F] text-[#050801] opacity-0 shadow-lg transition-all duration-200 group-hover:scale-100 group-hover:opacity-100">
            <Play className="h-4.5 w-4.5 translate-x-[1px] fill-current" />
          </span>
        </div>

        {/* Top-left rating + match badge */}
        <div className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded bg-black/82 px-1.5 py-0.5 font-mono text-[10px] font-bold backdrop-blur-sm">
          {item.averageScore !== undefined && (
            <span className="inline-flex items-center gap-0.5 text-[#FBBF24]">
              <Star className="h-2.5 w-2.5 fill-[#FBBF24]" aria-hidden="true" />
              {(item.averageScore / 10).toFixed(1)}
            </span>
          )}
          {item.averageScore !== undefined && <span className="text-white/25">|</span>}
          <span className="text-[#9AE61F]">{item.matchScore}%</span>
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
                : "bg-[#9AE61F]/20 text-[#9AE61F]"
            }`}
          >
            {isPtw ? "PTW" : "New"}
          </span>
        </div>
      </button>

      {/* Clean below-poster metadata matching reanime.cz */}
      <div className="mt-2 space-y-0.5 px-0.5">
        <div className="flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} aria-hidden="true" />
          <h3 className="truncate text-[13px] font-semibold text-white">
            <button
              type="button"
              onClick={() => onInspect(item)}
              className="w-full truncate text-left transition-colors hover:text-[#9AE61F]"
            >
              {item.title}
            </button>
          </h3>
        </div>
        <p className="truncate pl-3 font-mono text-[11px] text-zinc-400">
          {isSequel && item.sequelOf ? (
            <span className="text-[#F472B6]">
              Sequel · {item.sequelOf}
            </span>
          ) : (
            <>
              {item.studio}
              {item.year ? ` · ${item.year}` : ""}
            </>
          )}
        </p>
      </div>
    </motion.article>
  );
}
