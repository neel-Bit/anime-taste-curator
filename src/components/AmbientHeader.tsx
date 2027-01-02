"use client";

import { ExternalLink, RefreshCw, SlidersHorizontal, Sparkles } from "lucide-react";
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
  const isRealAccount =
    connectedAccount && !connectedAccount.username.includes("(Sample)");
  const profileUrl = isRealAccount
    ? connectedAccount.provider === "anilist"
      ? `https://anilist.co/user/${encodeURIComponent(connectedAccount.username)}/animelist`
      : `https://myanimelist.net/animelist/${encodeURIComponent(connectedAccount.username)}`
    : undefined;

  return (
    <header className="fixed inset-x-0 top-0 z-40 h-16 border-b border-white/[0.08] bg-black/92 backdrop-blur-xl">
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-red-500/45 bg-zinc-950 shadow-sm">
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
            <span className="text-xl font-black italic text-red-500">.</span>
            <span className="ml-2 hidden font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-400 sm:inline">
              Curator
            </span>
          </div>
        </button>

        {/* Right Actions */}
        <nav aria-label="Workspace actions" className="flex items-center gap-2.5">
          {connectedAccount && (
            <div className="hidden items-center gap-2 rounded-lg border border-white/10 bg-[#0B0B0D] px-2.5 py-1.5 md:flex">
              {connectedAccount.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={connectedAccount.avatarUrl}
                  alt=""
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-red-500/20 text-[10px] font-bold uppercase text-red-400"
                  aria-hidden="true"
                >
                  {connectedAccount.username.slice(0, 1)}
                </span>
              )}
              {profileUrl ? (
                <a
                  href={profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-[140px] items-center gap-1 truncate text-xs font-medium text-white transition-colors hover:text-red-400"
                >
                  <span className="truncate">{connectedAccount.username}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-red-400" aria-hidden="true" />
                </a>
              ) : (
                <span className="max-w-[120px] truncate text-xs font-medium text-white">
                  {connectedAccount.username}
                </span>
              )}
              <span className="font-mono text-[10px] uppercase text-zinc-400">
                {connectedAccount.provider}
              </span>
              <button
                type="button"
                onClick={onResync}
                disabled={isSyncing}
                aria-label="Re-sync recent activity"
                className="inline-flex h-5 w-5 items-center justify-center rounded text-zinc-400 transition-colors hover:text-red-400 disabled:opacity-50"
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
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B0B0D] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-red-500/50 hover:text-white sm:inline-flex"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
              Tune
            </button>
          )}

          <button
            type="button"
            onClick={entryCount > 0 ? onPrimaryAction : onOpenSync}
            disabled={isGenerating}
            className="re-skew inline-flex h-9 items-center justify-center bg-red-600 px-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:bg-red-500 hover:shadow-[0_0_20px_-4px_rgba(239,68,68,0.65)] disabled:opacity-55"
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
