"use client";

import {
  Compass,
  Link2,
  ListOrdered,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

interface LeftIconRailProps {
  hasEntries: boolean;
  hasRecommendations: boolean;
  onGoTop: () => void;
  onOpenSync: () => void;
  onGoFeed: () => void;
  onOpenRankPtw: () => void;
  onCycleMascot: () => void;
  onOpenTasteDrawer: () => void;
}

export function LeftIconRail({
  hasEntries,
  hasRecommendations,
  onOpenSync,
  onGoFeed,
  onOpenRankPtw,
  onCycleMascot,
  onOpenTasteDrawer,
}: LeftIconRailProps) {
  const navItems = [
    {
      label: "Recommendations",
      icon: Compass,
      onClick: onGoFeed,
      active: hasRecommendations,
      show: true,
    },
    {
      label: "Connect / Sync MAL",
      icon: Link2,
      onClick: onOpenSync,
      active: !hasRecommendations,
      show: true,
    },
    {
      label: "Rank PTW",
      icon: ListOrdered,
      onClick: onOpenRankPtw,
      active: false,
      show: hasEntries,
    },
    {
      label: "Switch Mascot",
      icon: Sparkles,
      onClick: onCycleMascot,
      active: false,
      show: true,
    },
  ].filter((item) => item.show);

  return (
    <aside
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 top-16 z-30 hidden w-14 flex-col items-center justify-between border-r border-white/[0.06] bg-black/95 py-4 md:flex"
    >
      <div className="flex flex-col items-center gap-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              title={item.label}
              aria-label={item.label}
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-all ${
                item.active
                  ? "border border-red-500/45 bg-red-500/12 text-red-400"
                  : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {hasEntries && (
        <button
          type="button"
          onClick={onOpenTasteDrawer}
          title="Taste Profile & Exclusions"
          aria-label="Taste Profile & Exclusions"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-red-400"
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      )}
    </aside>
  );
}
