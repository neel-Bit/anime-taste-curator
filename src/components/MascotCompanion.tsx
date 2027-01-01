"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Shuffle, Sparkles } from "lucide-react";
import { ANIME_MASCOTS, type AnimeMascot } from "@/lib/mascots";

interface MascotCompanionProps {
  mascot: AnimeMascot;
  onSelectMascot: (id: string) => void;
  onCycleMascot: () => void;
}

export function MascotCompanion({
  mascot,
  onSelectMascot,
  onCycleMascot,
}: MascotCompanionProps) {
  return (
    <div className="relative mx-auto w-full max-w-sm lg:ml-auto lg:mr-0">
      {/* Soft joyful aura behind mascot */}
      <div
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[32px] blur-2xl transition-colors duration-500"
        style={{
          background: `radial-gradient(65% 65% at 50% 45%, ${mascot.accentHex}38 0%, rgba(229,169,92,0.14) 55%, transparent 100%)`,
        }}
        aria-hidden="true"
      />

      <div className="relative overflow-hidden rounded-3xl border border-border-strong/55 bg-surface/90 p-4 shadow-[0_24px_70px_-30px_rgba(0,0,0,0.75)] backdrop-blur-sm">
        {/* Top bar */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider"
            style={{
              color: mascot.accentHex,
              borderColor: `${mascot.accentHex}45`,
              backgroundColor: mascot.softBg,
            }}
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {mascot.moodTag}
          </span>

          <button
            type="button"
            onClick={onCycleMascot}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-muted bg-canvas/80 px-2.5 text-[11px] font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
            aria-label="Switch anime mascot"
          >
            <Shuffle className="h-3 w-3" aria-hidden="true" />
            Next
          </button>
        </div>

        {/* Animated character portrait + speech bubble */}
        <AnimatePresence mode="wait">
          <motion.div
            key={mascot.id}
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 280, damping: 24 }}
            className="flex items-center gap-3.5"
          >
            <div
              className="relative h-28 w-24 shrink-0 overflow-hidden rounded-2xl border-2 shadow-lg sm:h-32 sm:w-28"
              style={{
                borderColor: `${mascot.accentHex}65`,
                backgroundColor: mascot.softBg,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mascot.imageUrl}
                alt={`${mascot.name} from ${mascot.series}`}
                className="h-full w-full object-cover object-top"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div
                className="relative rounded-2xl rounded-tl-sm border px-3 py-2.5 text-xs leading-relaxed text-ink-primary"
                style={{
                  borderColor: `${mascot.accentHex}35`,
                  backgroundColor: "rgba(14, 16, 21, 0.72)",
                }}
              >
                &ldquo;{mascot.quote}&rdquo;
              </div>

              <div className="min-w-0">
                <p className="truncate font-display text-sm font-semibold text-ink-primary">
                  {mascot.name}{" "}
                  <span className="ml-1 font-normal text-[11px] text-ink-secondary">
                    {mascot.native}
                  </span>
                </p>
                <p className="truncate font-mono text-[10px] text-ink-secondary">
                  {mascot.series}
                </p>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Mini avatar switcher strip */}
        <div
          className="mt-3.5 flex items-center justify-between gap-1.5 border-t border-border-muted/70 pt-3"
          role="group"
          aria-label="Choose mascot character"
        >
          {ANIME_MASCOTS.map((m) => {
            const active = m.id === mascot.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMascot(m.id)}
                title={`${m.name} (${m.series})`}
                aria-label={`Choose ${m.name} as mascot`}
                aria-pressed={active}
                className={`relative h-9 w-9 overflow-hidden rounded-full border-2 transition-transform hover:scale-110 ${
                  active ? "scale-110 shadow-md" : "opacity-65 hover:opacity-100"
                }`}
                style={{
                  borderColor: active ? m.accentHex : "rgba(59, 67, 88, 0.6)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={m.imageUrl}
                  alt=""
                  className="h-full w-full object-cover object-top"
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
