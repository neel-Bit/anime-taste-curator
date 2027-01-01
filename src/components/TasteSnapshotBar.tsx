"use client";

import { motion } from "framer-motion";
import {
  Bookmark,
  Clapperboard,
  Clock,
  Gem,
  ListOrdered,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Star,
  ThumbsDown,
} from "lucide-react";
import type { TasteProfile, TasteSettings } from "@/lib/types";

interface TasteSnapshotBarProps {
  profile: TasteProfile;
  settings: TasteSettings;
  isGenerating: boolean;
  onToggleHiddenGem: () => void;
  onOpenTasteDrawer: () => void;
  onOpenCustomPtw: () => void;
  onGenerate: () => void;
}

export function TasteSnapshotBar({
  profile,
  settings,
  isGenerating,
  onToggleHiddenGem,
  onOpenTasteDrawer,
  onOpenCustomPtw,
  onGenerate,
}: TasteSnapshotBarProps) {
  const pills = [
    {
      label: `Liked (${settings.minPositiveScore}+)`,
      value: profile.favorites.length,
      icon: Star,
      tone: "text-amber-accent bg-amber-accent/10 border-amber-accent/25",
    },
    {
      label: "Recent Watches",
      value: profile.recentWatches.length,
      icon: Clock,
      tone: "text-indigo-accent bg-indigo-accent/10 border-indigo-accent/25",
    },
    {
      label: "Dropped / Low",
      value: profile.dislikes.length,
      icon: ThumbsDown,
      tone: "text-rose-accent bg-rose-accent/10 border-rose-accent/25",
    },
    {
      label: "PTW Queue",
      value: profile.ptwPool.length,
      icon: Bookmark,
      tone: "text-sage-accent bg-sage-accent/10 border-sage-accent/25",
    },
  ];

  const keyStudios = profile.topStudios.slice(0, 3);
  const keyDirectors = profile.topDirectors.slice(0, 3);
  const keyTags = profile.topTags.slice(0, 5);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-border-muted bg-surface/85 p-5 sm:p-6"
    >
      <div className="space-y-4">
        {/* Bucket Counts */}
        <ul
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
          aria-label="Taste profile counts"
        >
          {pills.map((pill) => {
            const Icon = pill.icon;
            return (
              <li
                key={pill.label}
                className={`flex min-w-0 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 ${pill.tone}`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="flex min-w-0 items-baseline gap-1.5">
                  <span className="font-mono text-base font-semibold tabular-nums text-ink-primary">
                    {pill.value}
                  </span>
                  <span className="truncate text-xs text-ink-secondary">{pill.label}</span>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleHiddenGem}
              aria-pressed={settings.hiddenGemMode}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                settings.hiddenGemMode
                  ? "border-amber-accent/55 bg-amber-accent/14 text-amber-accent"
                  : "border-border-muted bg-canvas/70 text-ink-secondary hover:border-border-strong hover:text-ink-primary"
              }`}
            >
              <Gem className="h-4 w-4 shrink-0" aria-hidden="true" />
              Hidden Gem Mode
            </button>

            <button
              type="button"
              onClick={onOpenCustomPtw}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-amber-accent/35 bg-amber-accent/10 px-3.5 py-2 text-xs font-medium text-amber-accent transition-colors hover:bg-amber-accent/18 sm:text-sm"
            >
              <ListOrdered className="h-4 w-4 shrink-0" aria-hidden="true" />
              Rank Custom PTW
            </button>

            <button
              type="button"
              onClick={onOpenTasteDrawer}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-border-strong/70 bg-canvas/70 px-3.5 py-2 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60 hover:bg-surface-elevated sm:text-sm"
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-indigo-accent" aria-hidden="true" />
              Edit Notes & Exclusions
            </button>
          </div>

          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="kura-joy-btn inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2 text-sm font-semibold shadow-sm transition-all hover:-translate-y-0.5 disabled:opacity-55 disabled:hover:translate-y-0"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {isGenerating ? "Curating Picks…" : "Curate Recommendations"}
          </button>
        </div>
      </div>

      {/* Extracted Taste Signals */}
      {(keyStudios.length > 0 || keyDirectors.length > 0 || keyTags.length > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-muted/70 pt-4 text-xs">
          {keyDirectors.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-ink-secondary">
              <Clapperboard className="h-3.5 w-3.5 text-indigo-accent" aria-hidden="true" />
              <span className="sr-only">Top directors:</span>
              {keyDirectors.map((d) => (
                <span
                  key={d.name}
                  className="rounded-md border border-indigo-accent/25 bg-indigo-accent/10 px-2 py-0.5 text-ink-primary"
                >
                  {d.name}
                </span>
              ))}
            </span>
          )}
          {keyStudios.map((s) => (
            <span
              key={s.name}
              className="rounded-md border border-border-muted bg-canvas px-2 py-0.5 font-mono text-[11px] text-ink-primary"
            >
              {s.name}
            </span>
          ))}
          {keyTags.map((t) => (
            <span
              key={t.name}
              className="rounded-md border border-border-muted/80 bg-surface-elevated/70 px-2 py-0.5 text-ink-secondary"
            >
              #{t.name}
            </span>
          ))}
        </div>
      )}
    </motion.section>
  );
}
