"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  Check,
  ChevronDown,
  Compass,
  Copy,
  Download,
  FastForward,
  FileCode2,
  FileSpreadsheet,
  Filter,
  Info,
  LayoutGrid,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import {
  formatRecommendationsCsv,
  formatRecommendationsMalXml,
  formatRecommendationsMarkdown,
  triggerDownload,
} from "@/lib/export";
import type { AnimeMascot } from "@/lib/mascots";
import { RecommendationCard } from "./RecommendationCard";
import type { RecommendationItem, RecommendationResponse } from "@/lib/types";

type FeedTab = "all" | "sequels" | "ptw" | "discover";

interface RecommendationFeedProps {
  data: RecommendationResponse;
  mascot: AnimeMascot;
  vibePrompt: string;
  maxEpisodes: number | null;
  isRegenerating: boolean;
  onChangeVibePrompt: (value: string) => void;
  onChangeMaxEpisodes: (value: number | null) => void;
  onRefine: () => void;
  onClearRefine: () => void;
  onClearCustomPtw: () => void;
  onInspect: (item: RecommendationItem) => void;
  onNotify: (kind: "success" | "error" | "info", message: string) => void;
}

const VIBE_CHIPS = [
  "12 episode isekai anime with 5-8 rating on mal",
  "Something shorter, 12 episodes, more psychological",
  "Quiet late-night atmosphere with adult characters",
  "Underrated pre-2012 directed classics",
];

export function RecommendationFeed({
  data,
  mascot,
  vibePrompt,
  maxEpisodes,
  isRegenerating,
  onChangeVibePrompt,
  onChangeMaxEpisodes,
  onRefine,
  onClearRefine,
  onClearCustomPtw,
  onInspect,
  onNotify,
}: RecommendationFeedProps) {
  const [activeTab, setActiveTab] = useState<FeedTab>(data.customPtwOnly ? "ptw" : "all");
  const [copiedMd, setCopiedMd] = useState(false);
  const tabIdPrefix = useId();
  const vibeId = useId();

  const sequelList = data.sequels ?? [];

  const items: RecommendationItem[] =
    activeTab === "sequels"
      ? sequelList
      : activeTab === "ptw"
      ? data.ptwPicks
      : activeTab === "discover"
      ? data.discoveries
      : data.recommendations;

  const tabs: { id: FeedTab; label: string; count: number; icon: typeof LayoutGrid }[] = data.customPtwOnly
    ? [{ id: "ptw", label: "Ranked From Your PTW", count: data.ptwPicks.length, icon: Bookmark }]
    : [
        { id: "all", label: "All Picks", count: data.recommendations.length, icon: LayoutGrid },
        { id: "sequels", label: "Sequels", count: sequelList.length, icon: FastForward },
        { id: "ptw", label: "From Plan-to-Watch", count: data.ptwPicks.length, icon: Bookmark },
        { id: "discover", label: "New Discoveries", count: data.discoveries.length, icon: Compass },
      ];

  const handleCopyMarkdown = async () => {
    try {
      const md = formatRecommendationsMarkdown(items, data.curationSummary);
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      onNotify("success", `Copied ${items.length} recommendations as Markdown.`);
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      onNotify("error", "Clipboard access was blocked by the browser.");
    }
  };

  const handleDownloadCsv = () => {
    const csv = formatRecommendationsCsv(items);
    triggerDownload(csv, "kura-anime-recommendations.csv", "text/csv;charset=utf-8");
    onNotify("success", "Downloaded CSV export.");
  };

  const handleDownloadXml = () => {
    const xml = formatRecommendationsMalXml(items);
    triggerDownload(xml, "kura-mal-plan-to-watch.xml", "application/xml;charset=utf-8");
    onNotify("success", "Downloaded MAL-compatible XML export.");
  };

  return (
    <section className="space-y-6" aria-label="Curated anime recommendations">
      {/* Curation Summary Banner */}
      <div className="rounded-2xl border border-border-muted bg-surface/90 p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex max-w-3xl items-start gap-3.5">
            <div
              className="hidden h-12 w-12 shrink-0 overflow-hidden rounded-2xl border-2 shadow-sm sm:block"
              style={{ borderColor: `${mascot.accentHex}70`, backgroundColor: mascot.softBg }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mascot.imageUrl}
                alt=""
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sage-accent/30 bg-sage-accent/10 px-2.5 py-0.5 font-mono text-[11px] text-sage-accent">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {data.engine === "algorithmic"
                    ? "Kura Affinity Engine"
                    : `AI-Curated · ${data.modelUsed}`}
                </span>
                <span className="font-mono text-[11px] text-ink-secondary">
                  {sequelList.length > 0 && `${sequelList.length} sequels · `}
                  {data.stats.ptwCandidatesEvaluated} PTW + {data.stats.discoveryCandidatesEvaluated} new evaluated
                  {data.stats.filteredOutAsSeen > 0 && ` · ${data.stats.filteredOutAsSeen} seen excluded`}
                  {data.stats.filteredOutAsPopular > 0 && ` · ${data.stats.filteredOutAsPopular} mainstream hidden`}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-ink-primary sm:text-[15px]">
                {data.curationSummary}
              </p>
              {data.notice && (
                <p className="flex items-start gap-2 rounded-xl border border-border-muted bg-canvas/70 px-3 py-2 text-xs text-ink-secondary">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-accent" aria-hidden="true" />
                  <span>{data.notice}</span>
                </p>
              )}
            </div>
          </div>

          {/* Export Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border-muted bg-canvas px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60 hover:text-indigo-accent"
            >
              {copiedMd ? (
                <Check className="h-3.5 w-3.5 text-sage-accent" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Copy Markdown
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border-muted bg-canvas px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60 hover:text-indigo-accent"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadXml}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border-muted bg-canvas px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60 hover:text-indigo-accent"
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              MAL XML
            </button>
          </div>
        </div>

        {/* Refine Vibe Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRefine();
          }}
          className="mt-5 space-y-2.5 border-t border-border-muted/70 pt-4"
        >
          <div className="flex flex-col gap-2.5 md:flex-row">
            <div className="flex-1">
              <label htmlFor={vibeId} className="visually-hidden">
                Refine recommendation vibe
              </label>
              <input
                id={vibeId}
                type="text"
                value={vibePrompt}
                onChange={(e) => onChangeVibePrompt(e.target.value)}
                placeholder="Refine vibe… e.g. Something shorter, 12 episodes, more psychological"
                className="h-11 w-full rounded-xl border border-border-strong/80 bg-canvas px-4 text-sm text-ink-primary placeholder:text-ink-secondary/65 focus:border-indigo-accent focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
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
                  className="h-11 appearance-none rounded-xl border border-border-strong/80 bg-canvas pl-3.5 pr-9 text-xs font-medium text-ink-primary focus:border-indigo-accent focus:outline-none sm:text-sm"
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

              {(vibePrompt || maxEpisodes) && (
                <button
                  type="button"
                  onClick={onClearRefine}
                  disabled={isRegenerating}
                  className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-border-muted bg-canvas px-3.5 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {data.activeFilters && data.activeFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
              <span className="inline-flex items-center gap-1 font-mono text-indigo-accent">
                <Filter className="h-3 w-3" aria-hidden="true" />
                Applied:
              </span>
              {data.activeFilters.map((label) => (
                <span
                  key={label}
                  className="rounded-md border border-indigo-accent/30 bg-indigo-accent/10 px-2 py-0.5 font-mono text-indigo-accent"
                >
                  {label}
                </span>
              ))}
            </div>
          )}

          {data.customPtwOnly && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-accent/30 bg-amber-accent/8 px-3.5 py-2 text-xs text-amber-accent">
              <span>Showing recommendations ranked strictly from your custom Plan-to-Watch list.</span>
              <button
                type="button"
                onClick={onClearCustomPtw}
                className="font-medium underline underline-offset-2 hover:text-ink-primary"
              >
                Back to full curation
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {VIBE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onChangeVibePrompt(chip)}
                className="rounded-lg border border-border-muted bg-canvas/55 px-2.5 py-1 text-[11px] text-ink-secondary transition-colors hover:border-indigo-accent/45 hover:text-ink-primary"
              >
                {chip}
              </button>
            ))}
          </div>
        </form>
      </div>

      {/* Dual-Tab / Split Recommendation Feed Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Recommendation categories"
          className="inline-flex flex-wrap gap-1 rounded-xl border border-border-muted bg-surface p-1"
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
                className={`relative flex min-h-[38px] items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  isSelected ? "text-ink-primary" : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="feed-tab-indicator"
                    className="absolute inset-0 rounded-lg border border-border-strong/60 bg-surface-elevated"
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
                <span className="relative z-10 rounded-full bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Exports reflect the active tab ({items.length} titles)
        </p>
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
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface/60 px-6 py-12 text-center">
            <div
              className="mb-3 h-16 w-16 overflow-hidden rounded-full border-2 shadow-md"
              style={{ borderColor: `${mascot.accentHex}70`, backgroundColor: mascot.softBg }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mascot.imageUrl}
                alt=""
                className="h-full w-full object-cover object-top"
              />
            </div>
            <p className="text-sm font-medium text-ink-primary">
              {activeTab === "sequels"
                ? "No unwatched aired sequels found for your top watched shows!"
                : "No titles matched this tab under the current filters."}
            </p>
            <p className="mt-1 max-w-md text-xs text-ink-secondary">
              {activeTab === "sequels"
                ? "Looks like you're impressively caught up — or try clearing active Refine filters to check again."
                : "Try relaxing Hidden Gem Mode, removing a hard exclusion, or clearing your episode cap."}
            </p>
          </div>
        ) : (
          <div
            className={`grid gap-5 transition-opacity duration-200 md:grid-cols-2 ${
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
