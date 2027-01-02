"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  FastForward,
  Info,
  Play,
  Shuffle,
  Sparkles,
  Star,
} from "lucide-react";
import { ANIME_MASCOTS, type AnimeMascot } from "@/lib/mascots";
import type { RecommendationItem } from "@/lib/types";

interface SpotlightSlide {
  id: string;
  title: string;
  image: string;
  score?: number; // 0..100
  format?: string;
  year?: number;
  matchScore?: number;
  isSequel?: boolean;
  synopsis: string;
  item?: RecommendationItem;
}

const DEFAULT_SHOWCASE: SpotlightSlide[] = [
  {
    id: "showcase-apothecary",
    title: "The Apothecary Diaries",
    image: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/161645-oqzTZYIvviWI.jpg",
    score: 87,
    format: "TV",
    year: 2023,
    synopsis:
      "Connect your MyAnimeList or AniList profile to rank your Plan-to-Watch backlog, spot sequels clearly, and discover shows matched to your directors, writers, and pacing taste.",
  },
  {
    id: "showcase-frieren",
    title: "Frieren: Beyond Journey’s End",
    image: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/154587-ivXNJ23SM1xB.jpg",
    score: 90,
    format: "TV",
    year: 2023,
    synopsis:
      "Skip generic top-10 popularity lists. Kura weighs the studios, key staff, and narrative tags behind your 6+/10 favorites — and surfaces honest caveats from your drops.",
  },
  {
    id: "showcase-bocchi",
    title: "BOCCHI THE ROCK!",
    image: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/130003-5F90a7BtsPQN.jpg",
    score: 87,
    format: "TV",
    year: 2022,
    synopsis:
      "Filter by multiple genres, episode length, or free-text mood prompts — and rank any pasted Plan-to-Watch list in seconds.",
  },
  {
    id: "showcase-yourname",
    title: "Your Name.",
    image: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/21519-1ayMXgNlmByb.jpg",
    score: 85,
    format: "MOVIE",
    year: 2016,
    synopsis:
      "Every aired sequel is automatically flagged with its prequel title and your rating so you never accidentally jump into a later season.",
  },
  {
    id: "showcase-demonslayer",
    title: "Demon Slayer: Kimetsu no Yaiba",
    image: "https://s4.anilist.co/file/anilistcdn/media/anime/banner/101922-33MtJGsUSxga.jpg",
    score: 82,
    format: "TV",
    year: 2019,
    synopsis:
      "100% free with zero API keys required. Sync by username, OAuth, XML/CSV export, or try the instant demo profile right below.",
  },
];

interface SpotlightHeroProps {
  recommendations: RecommendationItem[];
  hasEntries: boolean;
  mascot: AnimeMascot;
  onSelectMascot: (id: string) => void;
  onCycleMascot: () => void;
  onInspect: (item: RecommendationItem) => void;
  onPrimaryCta: () => void;
  onSecondaryCta: () => void;
}

export function SpotlightHero({
  recommendations,
  hasEntries,
  mascot,
  onSelectMascot,
  onCycleMascot,
  onInspect,
  onPrimaryCta,
  onSecondaryCta,
}: SpotlightHeroProps) {
  const slides = useMemo<SpotlightSlide[]>(() => {
    const withArt = recommendations.filter((r) => r.bannerImage || r.coverImage).slice(0, 6);
    if (withArt.length > 0) {
      return withArt.map((item) => ({
        id: item.id,
        title: item.title,
        image: item.bannerImage || item.coverImage || "",
        score: item.averageScore,
        format: item.format,
        year: item.year,
        matchScore: item.matchScore,
        isSequel: Boolean(item.isSequel || item.source === "SEQUEL"),
        synopsis: item.whyItFits,
        item,
      }));
    }
    return DEFAULT_SHOWCASE;
  }, [recommendations]);

  const [index, setIndex] = useState(0);
  const safeIndex = index % slides.length;
  const current = slides[safeIndex];

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 8500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const goPrev = () => setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setIndex((prev) => (prev + 1) % slides.length);

  return (
    <section
      aria-label="Featured spotlight"
      className="relative h-[430px] w-full overflow-hidden bg-black sm:h-[490px] lg:h-[520px]"
    >
      {/* Cross-fading widescreen key visual */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="absolute inset-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.image}
            alt=""
            className="h-full w-full object-cover object-[center_28%]"
          />
        </motion.div>
      </AnimatePresence>

      {/* Dual obsidian fade scrims matching reanime.cz */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/20"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/95 via-black/55 to-transparent"
        aria-hidden="true"
      />

      {/* Slide arrow controls (top-right, matching reanime.cz) */}
      {slides.length > 1 && (
        <div className="absolute right-4 top-20 z-20 flex items-center gap-1.5 sm:right-6">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous spotlight"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-black/60 text-zinc-200 backdrop-blur-sm transition-colors hover:border-[#9AE61F]/60 hover:text-[#9AE61F]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next spotlight"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-black/60 text-zinc-200 backdrop-blur-sm transition-colors hover:border-[#9AE61F]/60 hover:text-[#9AE61F]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Bottom content overlay */}
      <div className="relative z-10 flex h-full items-end justify-between gap-6 px-4 pb-8 pt-20 sm:px-8 sm:pb-10 lg:px-10">
        {/* Left editorial stack */}
        <div className="max-w-xl space-y-3.5">
          {/* Lime metadata pills */}
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold">
            {current.score !== undefined && (
              <span className="inline-flex items-center gap-1 rounded bg-black/80 px-2 py-1 text-[#9AE61F] ring-1 ring-white/10">
                <Star className="h-3 w-3 fill-[#9AE61F]" aria-hidden="true" />
                {(current.score / 10).toFixed(1)}
              </span>
            )}
            {current.format && (
              <span className="rounded bg-black/80 px-2 py-1 uppercase text-[#9AE61F] ring-1 ring-white/10">
                {current.format}
              </span>
            )}
            {current.year && (
              <span className="rounded bg-black/80 px-2 py-1 text-[#9AE61F] ring-1 ring-white/10">
                {current.year}
              </span>
            )}
            {current.matchScore !== undefined && (
              <span className="inline-flex items-center gap-1 rounded bg-[#9AE61F]/15 px-2 py-1 text-[#9AE61F] ring-1 ring-[#9AE61F]/40">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {current.matchScore}% Match
              </span>
            )}
            {current.isSequel && (
              <span className="inline-flex items-center gap-1 rounded bg-[#F472B6]/15 px-2 py-1 uppercase text-[#F472B6] ring-1 ring-[#F472B6]/40">
                <FastForward className="h-3 w-3" aria-hidden="true" />
                Sequel
              </span>
            )}
          </div>

          <h1 className="font-display text-3xl font-black tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] sm:text-5xl sm:leading-[1.06]">
            {current.title}
          </h1>

          <p className="line-clamp-3 max-w-lg text-sm leading-relaxed text-zinc-200/90">
            {current.synopsis}
          </p>

          {/* Skewed CTAs matching reanime.cz */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => (current.item ? onInspect(current.item) : onPrimaryCta())}
              className="re-skew inline-flex h-11 items-center justify-center bg-[#9AE61F] px-6 text-xs font-black uppercase tracking-wider text-[#050801] transition-all hover:bg-[#AAEE36] hover:shadow-[0_0_26px_-4px_rgba(154,230,31,0.7)]"
            >
              <span className="inline-flex items-center gap-2">
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                {current.item
                  ? "Details & Trailer"
                  : hasEntries
                  ? "Curate Picks"
                  : "Try Demo Profile"}
              </span>
            </button>

            <button
              type="button"
              onClick={onSecondaryCta}
              className="re-skew inline-flex h-11 items-center justify-center border border-white/25 bg-black/65 px-5 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-sm transition-colors hover:border-[#9AE61F]/60 hover:text-[#9AE61F]"
            >
              <span className="inline-flex items-center gap-2">
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                {hasEntries ? "Rank PTW" : "Connect Account"}
              </span>
            </button>
          </div>
        </div>

        {/* Right column: compact mascot pill + lime pagination dashes */}
        <div className="hidden flex-col items-end gap-4 lg:flex">
          <div className="flex w-72 items-center gap-2.5 rounded-xl border border-white/10 bg-black/75 p-2.5 backdrop-blur-md">
            <div
              className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border"
              style={{ borderColor: `${mascot.accentHex}75` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mascot.imageUrl}
                alt={`${mascot.name} from ${mascot.series}`}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[11px] leading-snug text-zinc-200">
                &ldquo;{mascot.quote}&rdquo;
              </p>
              <div className="mt-1 flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  {ANIME_MASCOTS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMascot(m.id)}
                      title={m.name}
                      aria-label={`Choose ${m.name}`}
                      className={`h-4 w-4 overflow-hidden rounded-full border transition-transform ${
                        m.id === mascot.id
                          ? "scale-110 border-[#9AE61F]"
                          : "border-white/20 opacity-50 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.imageUrl} alt="" className="h-full w-full object-cover object-top" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onCycleMascot}
                  aria-label="Switch mascot"
                  className="text-zinc-400 transition-colors hover:text-[#9AE61F]"
                >
                  <Shuffle className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {slides.length > 1 && (
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Spotlight slides">
              {slides.map((s, idx) => {
                const active = idx === safeIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Show ${s.title}`}
                    onClick={() => setIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      active ? "w-7 bg-[#9AE61F]" : "w-1.5 bg-white/30 hover:bg-white/60"
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
