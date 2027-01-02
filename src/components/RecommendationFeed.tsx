"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  FileSpreadsheet,
  Gem,
  Info,
  ListOrdered,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import {
  formatRecommendationsCsv,
  formatRecommendationsMalXml,
  formatRecommendationsMarkdown,
  triggerDownload,
} from "@/lib/export";
import { GenreMultiSelect } from "./GenreMultiSelect";
import { RecommendationCard } from "./RecommendationCard";
import type {
  RecommendationItem,
  RecommendationResponse,
  TasteProfile,
  TasteSettings,
} from "@/lib/types";

type FeedTab = "all" | "ptw" | "discover" | "more";

interface RecommendationFeedProps {
  data: RecommendationResponse;
  profile: TasteProfile;
  settings: TasteSettings;
  vibePrompt: string;
  selectedGenres: string[];
  maxEpisodes: number | null;
  isRegenerating: boolean;
  onChangeVibePrompt: (value: string) => void;
  onChangeSelectedGenres: (genres: string[]) => void;
  onChangeMaxEpisodes: (value: number | null) => void;
  onToggleHiddenGem: () => void;
  onOpenTasteDrawer: () => void;
  onOpenCustomPtw: () => void;
  onRefine: () => void;
  onClearRefine: () => void;
  onClearCustomPtw: () => void;
  onInspect: (item: RecommendationItem) => void;
  onNotify: (kind: "success" | "error" | "info", message: string) => void;
}

export function RecommendationFeed({
  data,
  profile,
  settings,
  vibePrompt,
  selectedGenres,
  maxEpisodes,
  isRegenerating,
  onChangeVibePrompt,
  onChangeSelectedGenres,
  onChangeMaxEpisodes,
  onToggleHiddenGem,
  onOpenTasteDrawer,
  onOpenCustomPtw,
  onRefine,
  onClearRefine,
  onClearCustomPtw,
  onInspect,
  onNotify,
}: RecommendationFeedProps) {
  const [activeTab, setActiveTab] = useState<FeedTab>(data.customPtwOnly ? "ptw" : "all");
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const tabIdPrefix = useId();
  const vibeId = useId();

  useEffect(() => {
    if (!exportOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!exportRef.current?.contains(e.target as Node)) setExportOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [exportOpen]);

  const moreList = data.moreRecommendations ?? [];

  const items: RecommendationItem[] =
    activeTab === "ptw"
      ? data.ptwPicks
      : activeTab === "discover"
      ? data.discoveries
      : activeTab === "more"
      ? moreList
      : data.recommendations;

  const topMatches = useMemo(() => {
    return [...data.recommendations]
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 5);
  }, [data.recommendations]);

  const tabs: { id: FeedTab; label: string; count: number }[] = data.customPtwOnly
    ? [{ id: "ptw", label: "Ranked PTW", count: data.ptwPicks.length }]
    : [
        { id: "all", label: "All", count: data.recommendations.length },
        { id: "ptw", label: "From PTW", count: data.ptwPicks.length },
        { id: "discover", label: "Discover", count: data.discoveries.length },
        { id: "more", label: "More", count: moreList.length },
      ];

  const activeHeading =
    activeTab === "ptw"
      ? data.customPtwOnly
        ? "Ranked From Your PTW"
        : "From Plan-to-Watch"
      : activeTab === "discover"
      ? "New Discoveries"
      : activeTab === "more"
      ? "More Recommendations"
      : "Curated For You";

  const hasActiveRefine = Boolean(
    vibePrompt.trim() || maxEpisodes || selectedGenres.length > 0
  );

  const handleCopyMarkdown = async () => {
    setExportOpen(false);
    try {
      const md = formatRecommendationsMarkdown(items, data.curationSummary);
      await navigator.clipboard.writeText(md);
      onNotify("success", `Copied ${items.length} picks as Markdown.`);
    } catch {
      onNotify("error", "Clipboard access was blocked by the browser.");
    }
  };

  const handleDownloadCsv = () => {
    setExportOpen(false);
    const csv = formatRecommendationsCsv(items);
    triggerDownload(csv, "kura-anime-recommendations.csv", "text/csv;charset=utf-8");
    onNotify("success", "Downloaded CSV export.");
  };

  const handleDownloadXml = () => {
    setExportOpen(false);
    const xml = formatRecommendationsMalXml(items);
    triggerDownload(xml, "kura-mal-plan-to-watch.xml", "application/xml;charset=utf-8");
    onNotify("success", "Downloaded MAL-compatible XML export.");
  };

  return (
    <section
      className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_310px]"
      aria-label="Curated anime recommendations"
    >
      {/* LEFT MAIN COLUMN: Refine + Section Header + Poster Grid */}
      <div className="min-w-0 space-y-5">
        {/* Refine Strip */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRefine();
          }}
          className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#0A0A0C] p-3"
        >
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1">
              <label htmlFor={vibeId} className="visually-hidden">
                Refine recommendation vibe
              </label>
              <input
                id={vibeId}
                type="text"
                value={vibePrompt}
                onChange={(e) => onChangeVibePrompt(e.target.value)}
                placeholder="Refine vibe… e.g. 12 episodes, slower pacing, psychological"
                className="h-10 w-full rounded-lg border border-white/10 bg-black px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#9AE61F] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <GenreMultiSelect
                selected={selectedGenres}
                onChange={onChangeSelectedGenres}
                disabled={isRegenerating}
              />

              <label htmlFor={`${vibeId}-eps`} className="visually-hidden">
                Episode length limit
              </label>
              <div className="relative">
                <select
                  id={`${vibeId}-eps`}
                  value={maxEpisodes ?? ""}
                  onChange={(e) =>
                    onChangeMaxEpisodes(e.target.value ? Number(e.target.value) : null)
                  }
                  className="h-10 appearance-none rounded-lg border border-white/10 bg-black pl-3 pr-8 text-xs font-medium text-white focus:border-[#9AE61F] focus:outline-none"
                >
                  <option value="">Any length</option>
                  <option value="13">≤ 13 eps</option>
                  <option value="26">≤ 26 eps</option>
                  <option value="52">≤ 52 eps</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
              </div>

              <button
                type="submit"
                disabled={isRegenerating}
                className="re-skew inline-flex h-10 shrink-0 items-center justify-center bg-[#9AE61F] px-5 text-xs font-black uppercase tracking-wider text-[#050801] transition-all hover:bg-[#AAEE36] disabled:opacity-55"
              >
                <span className="inline-flex items-center gap-1.5">
                  {isRegenerating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Refine
                </span>
              </button>

              {hasActiveRefine && (
                <button
                  type="button"
                  onClick={onClearRefine}
                  disabled={isRegenerating}
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-white/12 bg-black px-3 text-xs font-medium text-zinc-400 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {data.activeFilters && data.activeFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 px-0.5 text-[11px]">
              {data.activeFilters.map((label) => (
                <span
                  key={label}
                  className="rounded bg-[#9AE61F]/12 px-2 py-0.5 font-mono text-[#9AE61F] ring-1 ring-[#9AE61F]/30"
                >
                  {label}
                </span>
              ))}
            </div>
          )}

          {data.customPtwOnly && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-3 py-1.5 text-xs text-[#FBBF24]">
              <span>Ranked strictly from your custom Plan-to-Watch list.</span>
              <button
                type="button"
                onClick={onClearCustomPtw}
                className="font-semibold underline underline-offset-2 hover:text-white"
              >
                Back to full curation
              </button>
            </div>
          )}
        </form>

        {data.notice && (
          <p className="flex items-start gap-2 rounded-lg border border-white/10 bg-[#0A0A0C] px-3 py-2 text-xs text-zinc-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9AE61F]" aria-hidden="true" />
            <span>{data.notice}</span>
          </p>
        )}

        {/* Signature reanime.cz Section Header + Inline Tabs + Export */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="re-section-bar" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              {activeHeading}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div
              role="tablist"
              aria-label="Recommendation categories"
              className="flex items-center gap-3 text-xs sm:text-sm"
            >
              {tabs.map((tab, idx) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`${tabIdPrefix}-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={`${tabIdPrefix}-panel`}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowRight") {
                        e.preventDefault();
                        setActiveTab(tabs[(idx + 1) % tabs.length].id);
                      } else if (e.key === "ArrowLeft") {
                        e.preventDefault();
                        setActiveTab(tabs[(idx - 1 + tabs.length) % tabs.length].id);
                      }
                    }}
                    className={`relative pb-1 font-medium transition-colors ${
                      isSelected
                        ? "text-[#9AE61F]"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {tab.label}
                    <span className="ml-1 font-mono text-[10px] opacity-70">{tab.count}</span>
                    {isSelected && (
                      <motion.span
                        layoutId="re-tab-underline"
                        className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#9AE61F]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div ref={exportRef} className="relative">
              <button
                type="button"
                onClick={() => setExportOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={exportOpen}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/12 bg-[#0A0A0C] px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-[#9AE61F]/50 hover:text-white"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export
              </button>

              {exportOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+6px)] z-50 w-44 rounded-xl border border-white/15 bg-[#0A0A0C] p-1 shadow-2xl"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleCopyMarkdown}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-white transition-colors hover:bg-white/[0.06]"
                  >
                    <Copy className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                    Copy Markdown
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadCsv}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-white transition-colors hover:bg-white/[0.06]"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                    Download CSV
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadXml}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-white transition-colors hover:bg-white/[0.06]"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                    Download MAL XML
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Poster Card Grid */}
        <div
          id={`${tabIdPrefix}-panel`}
          role="tabpanel"
          aria-labelledby={`${tabIdPrefix}-tab-${activeTab}`}
          aria-busy={isRegenerating}
        >
          {isRegenerating && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-[#9AE61F]/30 bg-[#9AE61F]/10 px-3 py-2 text-xs font-medium text-[#9AE61F]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Updating recommendations…</span>
            </div>
          )}

          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#0A0A0C] px-6 py-12 text-center">
              <p className="text-sm font-medium text-white">
                No titles matched this tab under the current filters.
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Try unchecking a genre, relaxing Hidden Gems, or clearing your episode cap.
              </p>
            </div>
          ) : (
            <div
              className={`grid grid-cols-2 gap-x-3.5 gap-y-6 transition-opacity duration-200 sm:grid-cols-3 lg:grid-cols-4 ${
                isRegenerating ? "pointer-events-none opacity-50" : "opacity-100"
              }`}
            >
              <AnimatePresence mode="popLayout">
                {items.map((item, idx) => (
                  <RecommendationCard
                    key={`${activeTab}-${item.id}`}
                    item={item}
                    index={idx}
                    onInspect={onInspect}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT SIDEBAR: Top Matches (reanime.cz Top Trending style) + Taste Snapshot */}
      <aside className="space-y-6" aria-label="Top matches and taste summary">
        {/* Top Matches Widget */}
        {topMatches.length > 0 && (
          <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0C] p-4">
            <div className="mb-4 flex items-baseline justify-between border-b border-white/[0.07] pb-3">
              <h2 className="font-display text-lg font-bold leading-tight text-white">
                Top <span className="text-[#9AE61F]">Matches</span>
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                By Affinity
              </span>
            </div>

            <ol className="space-y-2.5">
              {topMatches.map((item, idx) => {
                const backdrop = item.bannerImage || item.coverImage;
                return (
                  <li key={`top-${item.id}`}>
                    <button
                      type="button"
                      onClick={() => onInspect(item)}
                      className="group relative flex h-[82px] w-full items-center overflow-hidden rounded-lg border border-white/[0.07] bg-zinc-950 text-left transition-colors hover:border-[#9AE61F]/40"
                    >
                      {backdrop && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={backdrop}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover opacity-25 grayscale transition-all duration-300 group-hover:scale-105 group-hover:opacity-60 group-hover:grayscale-0"
                        />
                      )}
                      <div
                        className="absolute inset-0 bg-gradient-to-r from-black via-black/75 to-black/35"
                        aria-hidden="true"
                      />

                      <span
                        className="re-rank-stroke relative z-10 w-12 shrink-0 select-none text-center font-display text-5xl"
                        aria-hidden="true"
                      >
                        {idx + 1}
                      </span>

                      <div className="relative z-10 min-w-0 flex-1 pr-3">
                        <p className="line-clamp-1 text-sm font-bold text-white transition-colors group-hover:text-[#9AE61F]">
                          {item.title}
                        </p>
                        <div className="mt-1 flex items-center gap-2 font-mono text-[11px]">
                          {item.averageScore !== undefined && (
                            <span className="inline-flex items-center gap-0.5 text-[#FBBF24]">
                              <Star className="h-3 w-3 fill-[#FBBF24]" aria-hidden="true" />
                              {(item.averageScore / 10).toFixed(1)}
                            </span>
                          )}
                          <span className="text-[#9AE61F] font-semibold">
                            {item.matchScore}% match
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Compact Taste Snapshot Widget */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0A0A0C] p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
            <h2 className="font-display text-base font-bold text-white">Taste Snapshot</h2>
            <span className="font-mono text-[10px] uppercase text-[#9AE61F]">
              {settings.minPositiveScore}+/10
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-2.5">
            {[
              { label: "Liked", value: profile.favorites.length },
              { label: "Recent", value: profile.recentWatches.length },
              { label: "Dropped / Low", value: profile.dislikes.length },
              { label: "PTW Queue", value: profile.ptwPool.length },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-lg border border-white/[0.06] bg-black px-3 py-2"
              >
                <dd className="font-mono text-lg font-bold tabular-nums text-white">
                  {s.value}
                </dd>
                <dt className="text-[11px] text-zinc-400">{s.label}</dt>
              </div>
            ))}
          </dl>

          <p className="text-xs leading-relaxed text-zinc-400">
            {data.curationSummary}
          </p>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onToggleHiddenGem}
              aria-pressed={settings.hiddenGemMode}
              className={`flex h-9 w-full items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors ${
                settings.hiddenGemMode
                  ? "border-[#9AE61F]/60 bg-[#9AE61F]/15 text-[#9AE61F]"
                  : "border-white/12 bg-black text-zinc-300 hover:border-white/25 hover:text-white"
              }`}
            >
              <Gem className="h-3.5 w-3.5" aria-hidden="true" />
              Hidden Gem Mode {settings.hiddenGemMode ? "ON" : "OFF"}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenCustomPtw}
                className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-black text-xs font-medium text-zinc-200 transition-colors hover:border-[#9AE61F]/50 hover:text-white"
              >
                <ListOrdered className="h-3.5 w-3.5 text-[#9AE61F]" aria-hidden="true" />
                Rank PTW
              </button>
              <button
                type="button"
                onClick={onOpenTasteDrawer}
                className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-black text-xs font-medium text-zinc-200 transition-colors hover:border-[#9AE61F]/50 hover:text-white"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#9AE61F]" aria-hidden="true" />
                Edit Profile
              </button>
            </div>
          </div>
        </div>
      </aside>
    </section>
  );
}
