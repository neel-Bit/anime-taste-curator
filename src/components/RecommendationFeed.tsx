"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  ChevronDown,
  Compass,
  Copy,
  Download,
  FileCode2,
  FileSpreadsheet,
  Info,
  LayoutGrid,
  Loader2,
  PlusCircle,
  RefreshCw,
  X,
} from "lucide-react";
import {
  formatRecommendationsCsv,
  formatRecommendationsMalXml,
  formatRecommendationsMarkdown,
  triggerDownload,
} from "@/lib/export";
import type { AnimeMascot } from "@/lib/mascots";
import { GenreMultiSelect } from "./GenreMultiSelect";
import { RecommendationCard } from "./RecommendationCard";
import type { RecommendationItem, RecommendationResponse } from "@/lib/types";

type FeedTab = "all" | "ptw" | "discover" | "more";

interface RecommendationFeedProps {
  data: RecommendationResponse;
  mascot: AnimeMascot;
  vibePrompt: string;
  selectedGenres: string[];
  maxEpisodes: number | null;
  isRegenerating: boolean;
  onChangeVibePrompt: (value: string) => void;
  onChangeSelectedGenres: (genres: string[]) => void;
  onChangeMaxEpisodes: (value: number | null) => void;
  onRefine: () => void;
  onClearRefine: () => void;
  onClearCustomPtw: () => void;
  onInspect: (item: RecommendationItem) => void;
  onNotify: (kind: "success" | "error" | "info", message: string) => void;
}

export function RecommendationFeed({
  data,
  mascot,
  vibePrompt,
  selectedGenres,
  maxEpisodes,
  isRegenerating,
  onChangeVibePrompt,
  onChangeSelectedGenres,
  onChangeMaxEpisodes,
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

  const tabs: { id: FeedTab; label: string; count: number; icon: typeof LayoutGrid }[] =
    data.customPtwOnly
      ? [{ id: "ptw", label: "Ranked From Your PTW", count: data.ptwPicks.length, icon: Bookmark }]
      : [
          { id: "all", label: "All Picks", count: data.recommendations.length, icon: LayoutGrid },
          { id: "ptw", label: "From PTW", count: data.ptwPicks.length, icon: Bookmark },
          { id: "discover", label: "New Discoveries", count: data.discoveries.length, icon: Compass },
          {
            id: "more",
            label: "More Recommendations",
            count: moreList.length,
            icon: PlusCircle,
          },
        ];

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
    <section className="space-y-5" aria-label="Curated anime recommendations">
      {/* Compact Summary & Refine Bar */}
      <div className="space-y-4 rounded-2xl border border-border-muted bg-surface/85 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="hidden h-9 w-9 shrink-0 overflow-hidden rounded-xl border sm:block"
              style={{ borderColor: `${mascot.accentHex}60`, backgroundColor: mascot.softBg }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mascot.imageUrl}
                alt=""
                className="h-full w-full object-cover object-top"
              />
            </div>
            <p className="truncate text-sm text-ink-primary/95">{data.curationSummary}</p>
          </div>

          {/* Compact Export Dropdown */}
          <div ref={exportRef} className="relative shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setExportOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border-muted bg-canvas/80 px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {exportOpen && (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+6px)] z-50 w-44 rounded-xl border border-border-strong/80 bg-surface p-1 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleCopyMarkdown}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-ink-primary transition-colors hover:bg-canvas"
                >
                  <Copy className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                  Copy Markdown
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleDownloadCsv}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-ink-primary transition-colors hover:bg-canvas"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                  Download CSV
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleDownloadXml}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-ink-primary transition-colors hover:bg-canvas"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                  Download MAL XML
                </button>
              </div>
            )}
          </div>
        </div>

        {data.notice && (
          <p className="flex items-start gap-2 rounded-xl border border-border-muted bg-canvas/60 px-3 py-2 text-xs text-ink-secondary">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-accent" aria-hidden="true" />
            <span>{data.notice}</span>
          </p>
        )}

        {/* Refine Form with Multi-Select Genre Dropdown */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRefine();
          }}
          className="space-y-2.5 border-t border-border-muted/60 pt-3.5"
        >
          <div className="flex flex-col gap-2 lg:flex-row">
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
                className="h-11 w-full rounded-xl border border-border-strong/70 bg-canvas px-4 text-sm text-ink-primary placeholder:text-ink-secondary/60 focus:border-indigo-accent focus:outline-none"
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
                  className="h-11 appearance-none rounded-xl border border-border-strong/70 bg-canvas pl-3.5 pr-9 text-xs font-medium text-ink-primary focus:border-indigo-accent focus:outline-none sm:text-sm"
                >
                  <option value="">Any length</option>
                  <option value="13">≤ 13 eps</option>
                  <option value="26">≤ 26 eps</option>
                  <option value="52">≤ 52 eps</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
                  aria-hidden="true"
                />
              </div>

              <button
                type="submit"
                disabled={isRegenerating}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-indigo-accent px-5 text-sm font-semibold text-[#0E1015] transition-opacity hover:opacity-92 disabled:opacity-55"
              >
                {isRegenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                Refine
              </button>

              {hasActiveRefine && (
                <button
                  type="button"
                  onClick={onClearRefine}
                  disabled={isRegenerating}
                  className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border border-border-muted bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Active filter pills (only shown when filters are applied) */}
          {data.activeFilters && data.activeFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {data.activeFilters.map((label) => (
                <span
                  key={label}
                  className="rounded-md bg-indigo-accent/12 px-2 py-0.5 font-mono text-indigo-accent"
                >
                  {label}
                </span>
              ))}
            </div>
          )}

          {data.customPtwOnly && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-accent/30 bg-amber-accent/8 px-3.5 py-2 text-xs text-amber-accent">
              <span>Showing picks ranked strictly from your custom Plan-to-Watch list.</span>
              <button
                type="button"
                onClick={onClearCustomPtw}
                className="font-medium underline underline-offset-2 hover:text-ink-primary"
              >
                Back to full curation
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Recommendation categories"
        className="inline-flex flex-wrap gap-1 rounded-xl border border-border-muted bg-surface/80 p-1"
      >
        {tabs.map((tab, idx) => {
          const Icon = tab.icon;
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
              className={`relative flex min-h-[36px] items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                isSelected ? "text-ink-primary" : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="feed-tab-indicator"
                  className="absolute inset-0 rounded-lg border border-border-strong/50 bg-surface-elevated"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={`relative z-10 h-3.5 w-3.5 ${
                  isSelected ? "text-indigo-accent" : "text-ink-secondary"
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10">{tab.label}</span>
              <span className="relative z-10 font-mono text-[10px] text-ink-secondary">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Cards Grid */}
      <div
        id={`${tabIdPrefix}-panel`}
        role="tabpanel"
        aria-labelledby={`${tabIdPrefix}-tab-${activeTab}`}
        aria-busy={isRegenerating}
        className="relative"
      >
        {isRegenerating && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-indigo-accent/30 bg-indigo-accent/10 px-3.5 py-2 text-xs font-medium text-indigo-accent">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>Updating recommendations…</span>
          </div>
        )}
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface/50 px-6 py-12 text-center">
            <p className="text-sm font-medium text-ink-primary">
              No titles matched this tab under the current filters.
            </p>
            <p className="mt-1 max-w-md text-xs text-ink-secondary">
              Try unchecking a genre, relaxing Hidden Gems, or clearing your episode cap.
            </p>
          </div>
        ) : (
          <div
            className={`grid gap-4 transition-opacity duration-200 md:grid-cols-2 ${
              isRegenerating ? "pointer-events-none opacity-55" : "opacity-100"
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
    </section>
  );
}
