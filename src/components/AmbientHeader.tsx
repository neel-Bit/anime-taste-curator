"use client";

import { KeyRound, RefreshCw, SlidersHorizontal, Sparkles } from "lucide-react";
import type { ConnectedAccount, ProviderConfig } from "@/lib/types";

interface AmbientHeaderProps {
  connectedAccount: ConnectedAccount | null;
  entryCount: number;
  isSyncing: boolean;
  hasServerGeminiKey: boolean;
  providerConfig: ProviderConfig;
  onResync: () => void;
  onOpenTasteDrawer: () => void;
  onOpenApiKeyModal: () => void;
}

export function AmbientHeader({
  connectedAccount,
  entryCount,
  isSyncing,
  hasServerGeminiKey,
  providerConfig,
  onResync,
  onOpenTasteDrawer,
  onOpenApiKeyModal,
}: AmbientHeaderProps) {
  const aiReady =
    hasServerGeminiKey ||
    Boolean(providerConfig.geminiApiKey) ||
    Boolean(providerConfig.openaiApiKey && providerConfig.openaiBaseUrl);

  return (
    <header className="sticky top-0 z-30 border-b border-border-muted/80 bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-accent/30 bg-indigo-accent/12 text-indigo-accent shadow-inner"
            aria-hidden="true"
          >
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-semibold tracking-tight text-ink-primary">
                Kura
              </span>
              <span className="hidden rounded-full border border-border-muted bg-surface px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-secondary sm:inline-flex">
                Anime Curator
              </span>
            </div>
            <p className="hidden truncate text-xs text-ink-secondary sm:block">
              Staff, studio & pacing intelligence
            </p>
          </div>
        </div>

        {/* Right Actions */}
        <nav aria-label="Workspace actions" className="flex items-center gap-2 sm:gap-2.5">
          {connectedAccount && (
            <div className="hidden items-center gap-2 rounded-full border border-border-muted bg-surface px-2.5 py-1 md:flex">
              {connectedAccount.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={connectedAccount.avatarUrl}
                  alt=""
                  className="h-5 w-5 rounded-full object-cover"
                />
              ) : (
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-accent/20 text-[10px] font-semibold uppercase text-indigo-accent"
                  aria-hidden="true"
                >
                  {connectedAccount.username.slice(0, 1)}
                </span>
              )}
              <span className="max-w-[130px] truncate text-xs font-medium text-ink-primary">
                {connectedAccount.username}
              </span>
              <span className="font-mono text-[10px] uppercase text-ink-secondary">
                {connectedAccount.provider}
              </span>
              <button
                type="button"
                onClick={onResync}
                disabled={isSyncing}
                aria-label="Re-sync recent activity"
                className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-surface-elevated hover:text-indigo-accent disabled:opacity-50"
                title="Re-sync recent activity"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          )}

          {entryCount > 0 && (
            <button
              type="button"
              onClick={onOpenTasteDrawer}
              className="inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-border-strong/70 bg-surface px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60 hover:bg-surface-elevated sm:text-sm"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-accent" aria-hidden="true" />
              <span className="hidden sm:inline">Taste Profile</span>
              <span className="sm:hidden">Tune</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenApiKeyModal}
            className="inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-border-muted bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary sm:text-sm"
          >
            <KeyRound
              className={`h-3.5 w-3.5 ${aiReady ? "text-sage-accent" : "text-ink-secondary"}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {aiReady ? "Settings · AI On" : "Settings"}
            </span>
          </button>
        </nav>
      </div>
    </header>
  );
}
