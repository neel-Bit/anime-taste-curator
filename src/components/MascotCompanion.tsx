"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Shuffle } from "lucide-react";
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
    <div className="relative mx-auto w-full max-w-xs lg:ml-auto lg:mr-0">
      <div
        className="pointer-events-none absolute -inset-3 -z-10 rounded-3xl blur-2xl opacity-70 transition-colors duration-500"
        style={{
          background: `radial-gradient(60% 60% at 50% 50%, ${mascot.accentHex}30 0%, transparent 100%)`,
        }}
        aria-hidden="true"
      />

      <div className="rounded-2xl border border-border-muted bg-surface/85 p-3.5">
        <AnimatePresence mode="wait">
          <motion.div
            key={mascot.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-3"
          >
            <div
              className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border"
              style={{
                borderColor: `${mascot.accentHex}60`,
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

            <div className="min-w-0 flex-1 space-y-1">
              <p className="line-clamp-2 text-xs leading-snug text-ink-primary">
                &ldquo;{mascot.quote}&rdquo;
              </p>
              <p className="truncate text-[11px] text-ink-secondary">
                {mascot.name} · {mascot.series}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border-muted/60 pt-2.5">
          <div className="flex items-center gap-1.5" role="group" aria-label="Choose mascot character">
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
                  className={`h-7 w-7 overflow-hidden rounded-full border transition-all ${
                    active ? "scale-105 opacity-100" : "border-border-muted opacity-55 hover:opacity-90"
                  }`}
                  style={active ? { borderColor: m.accentHex } : undefined}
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

          <button
            type="button"
            onClick={onCycleMascot}
            aria-label="Switch anime mascot"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-muted text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
          >
            <Shuffle className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
