"use client";

import { useEffect, useState } from "react";
import { RefreshCw, SlidersHorizontal, Sparkles } from "lucide-react";
import type { ConnectedAccount } from "@/lib/types";

interface AmbientHeaderProps {
  connectedAccount: ConnectedAccount | null;
  entryCount: number;
  isSyncing: boolean;
  isGenerating?: boolean;
  onResync: () => void;
  onOpenTasteDrawer: () => void;
  onPrimaryAction?: () => void;
  onOpenSync?: () => void;
}

export function AmbientHeader({
  connectedAccount,
  entryCount,
  isSyncing,
  isGenerating = false,
  onResync,
  onOpenTasteDrawer,
  onPrimaryAction,
  onOpenSync,
}: AmbientHeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 h-16 transition-all duration-300 ${
        scrolled
          ? "border-b border-white/[0.08] bg-black/90 backdrop-blur-xl"
          : "bg-gradient-to-b from-black/85 via-black/45 to-transparent"
      }`}
    >
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[#9AE61F]/40 bg-zinc-950 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/kura-icon.jpg"
              alt="Kura wise sage icon"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex items-baseline gap-0.5 leading-none">
            <span className="font-display text-xl font-black italic tracking-tight text-white">
              KURA
            </span>
            <span className="text-xl font-black italic text-[#9AE61F]">.</span>
            <span className="ml-2 hidden font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-400 sm:inline">
              Curator
            </span>
          </div>
        </button>

        {/* Right Actions */}
        <nav aria-label="Workspace actions" className="flex items-center gap-2.5">
          {connectedAccount && (
            <div className="hidden items-center gap-2 rounded-lg border border-white/10 bg-black/65 px-2.5 py-1.5 backdrop-blur-md md:flex">
              {connectedAccount.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={connectedAccount.avatarUrl}
                  alt=""
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-[#9AE61F]/20 text-[10px] font-bold uppercase text-[#9AE61F]"
                  aria-hidden="true"
                >
                  {connectedAccount.username.slice(0, 1)}
                </span>
              )}
              <span className="max-w-[120px] truncate text-xs font-medium text-white">
                {connectedAccount.username}
              </span>
              <span className="font-mono text-[10px] uppercase text-zinc-400">
                {connectedAccount.provider}
              </span>
              <button
                type="button"
                onClick={onResync}
                disabled={isSyncing}
                aria-label="Re-sync recent activity"
                className="inline-flex h-5 w-5 items-center justify-center rounded text-zinc-400 transition-colors hover:text-[#9AE61F] disabled:opacity-50"
                title="Re-sync recent activity"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isSyncing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          )}

          {entryCount > 0 && (
            <button
              type="button"
              onClick={onOpenTasteDrawer}
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-black/55 px-3 text-xs font-medium text-zinc-200 backdrop-blur-md transition-colors hover:border-[#9AE61F]/50 hover:text-white sm:inline-flex"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#9AE61F]" aria-hidden="true" />
              Tune
            </button>
          )}

          <button
            type="button"
            onClick={entryCount > 0 ? onPrimaryAction : onOpenSync}
            disabled={isGenerating}
            className="re-skew inline-flex h-9 items-center justify-center bg-[#9AE61F] px-4 text-xs font-black uppercase tracking-wider text-[#050801] transition-all hover:bg-[#AAEE36] hover:shadow-[0_0_20px_-4px_rgba(154,230,31,0.6)] disabled:opacity-55"
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {entryCount > 0 ? (isGenerating ? "Curating…" : "Curate") : "Sync List"}
            </span>
          </button>
        </nav>
      </div>
    </header>
  );
}
