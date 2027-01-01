"use client";

import { motion } from "framer-motion";
import { Gem, ListOrdered, Loader2, SlidersHorizontal, Sparkles } from "lucide-react";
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
  const stats = [
    { label: `Liked (${settings.minPositiveScore}+)`, value: profile.favorites.length },
    { label: "Recent", value: profile.recentWatches.length },
    { label: "Dropped / Low", value: profile.dislikes.length },
    { label: "PTW Queue", value: profile.ptwPool.length },
  ];

  const topLine = [
    ...profile.topDirectors.slice(0, 1).map((d) => d.name),
    ...profile.topStudios.slice(0, 2).map((s) => s.name),
    ...profile.topGenres.slice(0, 2).map((g) => g.name),
  ].join(" · ");

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-border-muted bg-surface/80 p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Clean inline stats */}
        <div className="space-y-1.5">
          <dl
            className="flex flex-wrap items-baseline gap-x-6 gap-y-2"
            aria-label="Taste profile counts"
          >
            {stats.map((s) => (
              <div key={s.label} className="flex items-baseline gap-1.5">
                <dd className="font-mono text-lg font-semibold tabular-nums text-ink-primary">
                  {s.value}
                </dd>
                <dt className="text-xs text-ink-secondary">{s.label}</dt>
              </div>
            ))}
          </dl>
          {topLine && (
            <p className="text-xs text-ink-secondary/85">
              Top signals: <span className="text-ink-primary/85">{topLine}</span>
            </p>
          )}
        </div>

        {/* Clean action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleHiddenGem}
            aria-pressed={settings.hiddenGemMode}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors sm:text-sm ${
              settings.hiddenGemMode
                ? "border-amber-accent/55 bg-amber-accent/14 text-amber-accent"
                : "border-border-muted bg-canvas/60 text-ink-secondary hover:border-border-strong hover:text-ink-primary"
            }`}
          >
            <Gem className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Hidden Gems
          </button>

          <button
            type="button"
            onClick={onOpenCustomPtw}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border-muted bg-canvas/60 px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary sm:text-sm"
          >
            <ListOrdered className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Rank PTW
          </button>

          <button
            type="button"
            onClick={onOpenTasteDrawer}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border-muted bg-canvas/60 px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary sm:text-sm"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Edit
          </button>

          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="kura-joy-btn inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold shadow-sm transition-all hover:-translate-y-0.5 disabled:opacity-55 disabled:hover:translate-y-0"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {isGenerating ? "Curating…" : "Curate Picks"}
          </button>
        </div>
      </div>
    </motion.section>
  );
}
