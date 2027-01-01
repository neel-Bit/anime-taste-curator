"use client";

import { useId, useState } from "react";
import { Clapperboard, Gem, Plus, Sparkles, Star, X } from "lucide-react";
import { useNativeDialog } from "./useNativeDialog";
import type { AnimeEntry, TasteSettings } from "@/lib/types";

interface TasteProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  favorites: AnimeEntry[];
  dislikes: AnimeEntry[];
  settings: TasteSettings;
  onUpdateSettings: (next: TasteSettings) => void;
  onUpdateAppealNote: (key: string, note: string) => void;
  onApplyAndCurate: () => void;
}

const SUGGESTED_EXCLUSIONS = [
  "no dense isekai",
  "avoid excessive fanservice",
  "no harem tropes",
  "skip battle shounen",
];

export function TasteProfileDrawer({
  open,
  onClose,
  favorites,
  dislikes,
  settings,
  onUpdateSettings,
  onUpdateAppealNote,
  onApplyAndCurate,
}: TasteProfileDrawerProps) {
  const dialogRef = useNativeDialog(open, onClose);
  const titleId = useId();
  const exclusionInputId = useId();
  const moodSliderId = useId();
  const [newExclusion, setNewExclusion] = useState("");

  const addExclusion = (val: string) => {
    const clean = val.trim();
    if (!clean) return;
    if (settings.exclusions.some((e) => e.toLowerCase() === clean.toLowerCase())) {
      setNewExclusion("");
      return;
    }
    onUpdateSettings({
      ...settings,
      exclusions: [...settings.exclusions, clean],
    });
    setNewExclusion("");
  };

  const removeExclusion = (val: string) => {
    onUpdateSettings({
      ...settings,
      exclusions: settings.exclusions.filter((e) => e !== val),
    });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="kura-dialog kura-drawer"
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b border-border-muted px-6 py-5">
        <div>
          <h1 id={titleId} className="font-display text-lg font-semibold text-ink-primary">
            Taste Profile & Tuning
          </h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Shape what Kura weighs most before running the two-stage curation pipeline.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close taste profile editor"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-muted text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
        {/* Toggles */}
        <section className="space-y-3">
          <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
            Curation Switches
          </h2>

          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-border-muted bg-canvas/70 p-4 transition-colors hover:border-border-strong">
            <div className="flex gap-3">
              <Gem className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-accent" aria-hidden="true" />
              <div>
                <span className="block text-sm font-medium text-ink-primary">
                  Hidden Gem Mode
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-secondary">
                  Filters out titles ranked inside the top 150 most popular on MAL / AniList.
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.hiddenGemMode}
              onChange={(e) =>
                onUpdateSettings({ ...settings, hiddenGemMode: e.target.checked })
              }
              className="mt-1 h-4.5 w-4.5 shrink-0 rounded accent-amber-accent"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-border-muted bg-canvas/70 p-4 transition-colors hover:border-border-strong">
            <div className="flex gap-3">
              <Clapperboard
                className="mt-0.5 h-4.5 w-4.5 shrink-0 text-indigo-accent"
                aria-hidden="true"
              />
              <div>
                <span className="block text-sm font-medium text-ink-primary">
                  Staff & Studio Weighting
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-secondary">
                  Boosts overlapping directors, series composers, original creators, and studios from your {settings.minPositiveScore}+/10 list.
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.staffStudioWeighting}
              onChange={(e) =>
                onUpdateSettings({ ...settings, staffStudioWeighting: e.target.checked })
              }
              className="mt-1 h-4.5 w-4.5 shrink-0 rounded accent-indigo-accent"
            />
          </label>

          <div className="rounded-xl border border-border-muted bg-canvas/70 p-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-ink-primary">
                Include Rated Shows From
              </span>
              <span className="font-mono text-xs text-amber-accent">
                {settings.minPositiveScore}+ / 10
              </span>
            </div>
            <fieldset className="grid grid-cols-3 gap-2">
              <legend className="visually-hidden">Minimum positive score threshold</legend>
              {[6, 7, 8].map((score) => {
                const active = settings.minPositiveScore === score;
                return (
                  <label
                    key={score}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-center font-mono text-xs font-medium transition-colors ${
                      active
                        ? "border-amber-accent/55 bg-amber-accent/15 text-amber-accent"
                        : "border-border-muted bg-surface text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    <input
                      type="radio"
                      name="min-pos-score"
                      value={score}
                      checked={active}
                      onChange={() =>
                        onUpdateSettings({ ...settings, minPositiveScore: score })
                      }
                      className="sr-only"
                    />
                    {score}+/10
                  </label>
                );
              })}
            </fieldset>
            <p className="mt-2 text-[11px] text-ink-secondary">
              Higher ratings still carry stronger weight (10/10 &gt; 8/10 &gt; 6/10).
            </p>
          </div>

          <div className="rounded-xl border border-border-muted bg-canvas/70 p-4">
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor={moodSliderId} className="text-sm font-medium text-ink-primary">
                Recent Mood Weighting
              </label>
              <span className="font-mono text-xs text-indigo-accent">
                {Math.round(settings.recentMoodWeight * 100)}%
              </span>
            </div>
            <input
              id={moodSliderId}
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.recentMoodWeight}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  recentMoodWeight: Number.parseFloat(e.target.value),
                })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-border-strong accent-indigo-accent"
            />
            <div className="mt-1.5 flex justify-between text-[11px] text-ink-secondary">
              <span>All-time favorites</span>
              <span>Recent finishes</span>
            </div>
          </div>
        </section>

        {/* Hard Exclusions */}
        <section className="space-y-3">
          <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
            Custom Hard Exclusions
          </h2>
          <div className="flex gap-2">
            <label htmlFor={exclusionInputId} className="visually-hidden">
              Add exclusion rule
            </label>
            <input
              id={exclusionInputId}
              type="text"
              value={newExclusion}
              onChange={(e) => setNewExclusion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addExclusion(newExclusion);
                }
              }}
              placeholder="e.g. no dense isekai"
              className="h-10 flex-1 rounded-xl border border-border-strong/80 bg-canvas px-3.5 text-sm text-ink-primary placeholder:text-ink-secondary/65 focus:border-indigo-accent focus:outline-none"
            />
            <button
              type="button"
              onClick={() => addExclusion(newExclusion)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border-strong bg-surface-elevated px-3.5 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_EXCLUSIONS.filter((s) => !settings.exclusions.includes(s)).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => addExclusion(s)}
                className="rounded-lg border border-border-muted bg-canvas/50 px-2.5 py-1 text-[11px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
              >
                + {s}
              </button>
            ))}
          </div>

          {settings.exclusions.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {settings.exclusions.map((rule) => (
                <span
                  key={rule}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-accent/35 bg-rose-accent/10 px-2.5 py-1 text-xs text-rose-accent"
                >
                  {rule}
                  <button
                    type="button"
                    onClick={() => removeExclusion(rule)}
                    aria-label={`Remove exclusion ${rule}`}
                    className="rounded hover:text-ink-primary"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Editable Appeal Notes on Top Favorites */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
              Appeal Notes for Top Favorites ({Math.min(favorites.length, 10)})
            </h2>
            <span className="text-[11px] text-ink-secondary">3–5 words each</span>
          </div>

          {favorites.length === 0 ? (
            <p className="rounded-xl border border-border-muted bg-canvas/60 p-4 text-xs text-ink-secondary">
              Rate a few titles 8/10 or higher to unlock appeal-note tuning.
            </p>
          ) : (
            <div className="space-y-2.5">
              {favorites.slice(0, 10).map((fav) => (
                <div
                  key={fav.key}
                  className="rounded-xl border border-border-muted bg-canvas/70 p-3"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-ink-primary">
                      {fav.title}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-amber-accent">
                      <Star className="h-3 w-3 fill-amber-accent/80" aria-hidden="true" />
                      {fav.score > 0 ? fav.score : "FAV"}
                    </span>
                  </div>
                  <label htmlFor={`note-${fav.key}`} className="visually-hidden">
                    Appeal note for {fav.title}
                  </label>
                  <input
                    id={`note-${fav.key}`}
                    type="text"
                    value={fav.appealNote ?? ""}
                    onChange={(e) => onUpdateAppealNote(fav.key, e.target.value)}
                    placeholder="e.g. slow-burn mystery, grounded pacing"
                    className="h-9 w-full rounded-lg border border-border-muted bg-surface px-3 text-xs text-ink-primary placeholder:text-ink-secondary/60 focus:border-indigo-accent focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Dislikes Reference */}
        {dislikes.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
              Negative Signals (Dropped / ≤ 5)
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {dislikes.slice(0, 12).map((d) => (
                <span
                  key={d.key}
                  className="rounded-lg border border-border-muted bg-canvas/60 px-2.5 py-1 text-xs text-ink-secondary"
                >
                  {d.title} {d.score > 0 ? `(${d.score})` : "· Dropped"}
                </span>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2.5 border-t border-border-muted px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-10 items-center rounded-xl border border-border-muted bg-canvas px-4 text-sm font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
        >
          Done
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onApplyAndCurate();
          }}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-accent px-5 text-sm font-semibold text-[#0E1015] transition-opacity hover:opacity-92"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          Apply & Curate Picks
        </button>
      </div>
    </dialog>
  );
}
