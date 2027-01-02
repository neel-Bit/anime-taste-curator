"use client";

import {
  Compass,
  Home,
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
  onGoTop,
  onOpenSync,
  onGoFeed,
  onOpenRankPtw,
  onCycleMascot,
  onOpenTasteDrawer,
}: LeftIconRailProps) {
  const navItems = [
    { label: "Spotlight", icon: Home, onClick: onGoTop, active: true, show: true },
    { label: "Connect / Import", icon: Link2, onClick: onOpenSync, active: false, show: true },
    {
      label: "Recommendations",
      icon: Compass,
      onClick: onGoFeed,
      active: false,
      show: hasRecommendations,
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
      className="fixed bottom-0 left-0 top-16 z-30 hidden w-14 flex-col items-center justify-between border-r border-white/[0.06] bg-black/90 py-4 backdrop-blur-md md:flex"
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
                  ? "border border-[#9AE61F]/40 bg-[#9AE61F]/12 text-[#9AE61F]"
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
          className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-[#9AE61F]"
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      )}
    </aside>
  );
}
