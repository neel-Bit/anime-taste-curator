"use client";

import { useCallback, useId, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  FileUp,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import { parseMalFile, parsePlainTextList } from "@/lib/parsers";
import type { AnimeEntry, ConnectedAccount } from "@/lib/types";

type HubTab = "connect" | "upload" | "paste";

interface OAuthBadge {
  username: string;
  avatarUrl?: string;
}

interface AccountImportHubProps {
  connectedAccount: ConnectedAccount | null;
  oauthStatus: {
    mal: OAuthBadge | null;
    anilist: OAuthBadge | null;
    oauthConfigured: { mal: boolean; anilist: boolean };
  };
  malClientId?: string;
  hasServerMalClientId?: boolean;
  isLoading: boolean;
  onSyncAniList: (username: string) => Promise<void>;
  onSyncMal: (username: string) => Promise<void>;
  onImportEntries: (entries: AnimeEntry[], sourceLabel: string) => Promise<void>;
  onLoadSample: () => Promise<void>;
  onResync: () => Promise<void>;
  onDisconnectOAuth: (provider: "mal" | "anilist") => Promise<void>;
  onNotify: (kind: "success" | "error" | "info", message: string) => void;
  onOpenApiKeyModal: () => void;
}

const SAMPLE_PASTE_PLACEHOLDER = `Favorites:
Monster - 10/10 [slow-burn mystery, moral complexity]
Mushishi - 10/10 [quiet atmosphere, episodic craft]
Odd Taxi - 9.5/10 [tight dialogue, noir ensemble]

Dropped:
Sword Art Online - 4/10 [rushed pacing, harem tropes]

Plan to Watch:
Paranoia Agent
The Tatami Galaxy
Kaiba`;

export function AccountImportHub({
  connectedAccount,
  oauthStatus,
  malClientId,
  hasServerMalClientId = false,
  isLoading,
  onSyncAniList,
  onSyncMal,
  onImportEntries,
  onLoadSample,
  onResync,
  onDisconnectOAuth,
  onNotify,
  onOpenApiKeyModal,
}: AccountImportHubProps) {
  const [activeTab, setActiveTab] = useState<HubTab>("connect");
  const [provider, setProvider] = useState<"anilist" | "mal">("mal");
  const [username, setUsername] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tabIdPrefix = useId();

  const tabs: { id: HubTab; label: string; icon: typeof Link2 }[] = [
    { id: "connect", label: "Connect MAL / AniList", icon: Link2 },
    { id: "upload", label: "Upload File", icon: FileUp },
    { id: "paste", label: "Paste Text", icon: ClipboardPaste },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveTab(tabs[(idx + 1) % tabs.length].id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveTab(tabs[(idx - 1 + tabs.length) % tabs.length].id);
    }
  };

  const handleSyncSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (!trimmed) {
      onNotify("error", `Enter your ${provider === "anilist" ? "AniList" : "MyAnimeList"} username first.`);
      return;
    }
    if (provider === "anilist") {
      await onSyncAniList(trimmed);
    } else {
      await onSyncMal(trimmed);
    }
  };

  const processFile = useCallback(
    async (file: File) => {
      setIsParsing(true);
      try {
        const entries = await parseMalFile(file);
        await onImportEntries(entries, file.name);
      } catch (err) {
        onNotify(
          "error",
          err instanceof Error ? err.message : "Could not parse the selected file."
        );
      } finally {
        setIsParsing(false);
      }
    },
    [onImportEntries, onNotify]
  );

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processFile(file);
  };

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteText.trim()) {
      onNotify("error", "Paste at least one anime title before importing.");
      return;
    }
    setIsParsing(true);
    try {
      const entries = parsePlainTextList(pasteText);
      await onImportEntries(entries, "Pasted List");
    } catch (err) {
      onNotify("error", err instanceof Error ? err.message : "Could not parse pasted text.");
    } finally {
      setIsParsing(false);
    }
  };

  const busy = isLoading || isParsing;

  return (
    <section className="rounded-2xl border border-border-muted bg-surface/90 p-5 shadow-[0_18px_60px_-30px_rgba(0,0,0,0.65)] sm:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink-primary sm:text-xl">
            Connect Account or Import List
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Sync directly from AniList or MyAnimeList, drop an exported XML/CSV list, or paste your favorites.
          </p>
        </div>

        <button
          type="button"
          onClick={onLoadSample}
          disabled={busy}
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-accent/35 bg-amber-accent/10 px-4 py-2 text-sm font-medium text-amber-accent transition-colors hover:bg-amber-accent/18 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          Try with Sample MAL Profile
        </button>
      </div>

      {/* Connected Account Strip */}
      {(connectedAccount || oauthStatus.mal || oauthStatus.anilist) && (
        <div className="mb-5 flex flex-wrap items-center gap-2.5 rounded-xl border border-border-muted bg-canvas/60 px-3.5 py-2.5">
          {connectedAccount && (
            <div className="flex items-center gap-2 text-xs text-ink-primary sm:text-sm">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-sage-accent" aria-hidden="true" />
              <span>
                Active:{" "}
                <strong className="font-medium text-ink-primary">
                  {connectedAccount.username}
                </strong>{" "}
                <span className="font-mono text-[11px] uppercase text-ink-secondary">
                  ({connectedAccount.provider} · {connectedAccount.totalEntries} entries)
                </span>
              </span>
              <button
                type="button"
                onClick={onResync}
                disabled={busy}
                className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-border-muted bg-surface px-2.5 py-1 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/50 hover:text-indigo-accent disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${busy ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Re-Sync Recent Activity
              </button>
            </div>
          )}

          {oauthStatus.anilist && (
            <div className="ml-auto flex items-center gap-1.5 rounded-full border border-indigo-accent/30 bg-indigo-accent/10 px-2.5 py-1 text-xs text-ink-primary">
              <span>AniList OAuth: {oauthStatus.anilist.username}</span>
              <button
                type="button"
                onClick={() => onDisconnectOAuth("anilist")}
                aria-label="Disconnect AniList OAuth"
                className="text-ink-secondary hover:text-rose-accent"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          )}

          {oauthStatus.mal && (
            <div className="ml-auto flex items-center gap-1.5 rounded-full border border-indigo-accent/30 bg-indigo-accent/10 px-2.5 py-1 text-xs text-ink-primary">
              <span>MAL OAuth: {oauthStatus.mal.username}</span>
              <button
                type="button"
                onClick={() => onDisconnectOAuth("mal")}
                aria-label="Disconnect MyAnimeList OAuth"
                className="text-ink-secondary hover:text-rose-accent"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Animated Accessible Tabs */}
      <div
        role="tablist"
        aria-label="Import source"
        className="mb-5 flex flex-wrap gap-1.5 rounded-xl border border-border-muted bg-canvas/70 p-1"
      >
        {tabs.map((tab, idx) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`${tabIdPrefix}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`${tabIdPrefix}-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`relative flex min-h-[38px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                isSelected ? "text-ink-primary" : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="import-hub-tab-indicator"
                  className="absolute inset-0 rounded-lg border border-border-strong/60 bg-surface-elevated shadow-sm"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 ${
                  isSelected ? "text-indigo-accent" : "text-ink-secondary"
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <AnimatePresence mode="wait">
        {activeTab === "connect" && (
          <motion.div
            key="connect"
            id={`${tabIdPrefix}-panel-connect`}
            role="tabpanel"
            aria-labelledby={`${tabIdPrefix}-tab-connect`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            <form onSubmit={handleSyncSubmit} className="grid gap-3 md:grid-cols-[auto_1fr_auto]">
              <fieldset className="flex items-center rounded-xl border border-border-muted bg-canvas p-1">
                <legend className="visually-hidden">Choose platform</legend>
                {(["mal", "anilist"] as const).map((p) => {
                  const checked = provider === p;
                  return (
                    <label
                      key={p}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                        checked
                          ? "bg-indigo-accent/18 text-indigo-accent"
                          : "text-ink-secondary hover:text-ink-primary"
                      }`}
                    >
                      <input
                        type="radio"
                        name="sync-provider"
                        value={p}
                        checked={checked}
                        onChange={() => setProvider(p)}
                        className="sr-only"
                      />
                      {p === "mal" ? "MyAnimeList" : "AniList"}
                    </label>
                  );
                })}
              </fieldset>

              <div>
                <label htmlFor={`${tabIdPrefix}-username`} className="visually-hidden">
                  {provider === "anilist" ? "AniList username" : "MyAnimeList username"}
                </label>
                <input
                  id={`${tabIdPrefix}-username`}
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={
                    provider === "mal"
                      ? "Enter your public MyAnimeList username…"
                      : "Enter public AniList username (zero API keys needed)…"
                  }
                  className="h-11 w-full rounded-xl border border-border-strong/80 bg-canvas px-4 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-indigo-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 min-w-[140px] items-center justify-center gap-2 rounded-xl bg-indigo-accent px-5 text-sm font-semibold text-[#0E1015] transition-opacity hover:opacity-92 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                Sync List
              </button>
            </form>

            {provider === "mal" && (
              hasServerMalClientId || malClientId ? (
                <p className="flex items-center gap-1.5 text-xs text-sage-accent">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    MyAnimeList API v2 Client ID ready — enter any public MAL username above. No Google or OpenAI key required.
                  </span>
                </p>
              ) : (
                <p className="text-xs text-ink-secondary">
                  Public MAL v2 sync needs a free <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[11px] text-ink-primary">MAL_CLIENT_ID</code>.{" "}
                  <button
                    type="button"
                    onClick={onOpenApiKeyModal}
                    className="font-medium text-indigo-accent underline decoration-indigo-accent/40 underline-offset-2 hover:decoration-indigo-accent"
                  >
                    Enter your MAL Client ID in Settings
                  </button>{" "}
                  (no Google or OpenAI key required).
                </p>
              )
            )}

            {/* OAuth2 buttons */}
            <div className="flex flex-wrap items-center gap-2.5 border-t border-border-muted/70 pt-3.5">
              <span className="text-xs text-ink-secondary">Private list or 1-click sign-in:</span>
              <a
                href="/api/auth/anilist"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-border-muted bg-canvas/80 px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60 hover:bg-surface-elevated"
              >
                <ExternalLink className="h-3.5 w-3.5 text-indigo-accent" aria-hidden="true" />
                Connect AniList
                {!oauthStatus.oauthConfigured.anilist && (
                  <span className="font-mono text-[10px] text-ink-secondary">(OAuth setup)</span>
                )}
              </a>
              <a
                href="/api/auth/mal"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-border-muted bg-canvas/80 px-3 py-1.5 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60 hover:bg-surface-elevated"
              >
                <ExternalLink className="h-3.5 w-3.5 text-amber-accent" aria-hidden="true" />
                Connect MyAnimeList
                {!oauthStatus.oauthConfigured.mal && (
                  <span className="font-mono text-[10px] text-ink-secondary">(PKCE setup)</span>
                )}
              </a>
            </div>
          </motion.div>
        )}

        {activeTab === "upload" && (
          <motion.div
            key="upload"
            id={`${tabIdPrefix}-panel-upload`}
            role="tabpanel"
            aria-labelledby={`${tabIdPrefix}-tab-upload`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors ${
                isDragging
                  ? "border-indigo-accent bg-indigo-accent/10"
                  : "border-border-strong/90 bg-canvas/60 hover:border-indigo-accent/55"
              }`}
            >
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-surface-elevated text-indigo-accent">
                {busy ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <p className="text-sm font-medium text-ink-primary">
                Drag and drop your MAL export (<code className="font-mono text-xs">.xml</code> /{" "}
                <code className="font-mono text-xs">.xml.gz</code>) or{" "}
                <code className="font-mono text-xs">.csv</code> /{" "}
                <code className="font-mono text-xs">.tsv</code>
              </p>
              <p className="mt-1 max-w-md text-xs text-ink-secondary">
                Compressed <code className="font-mono text-[11px]">.xml.gz</code> exports decompress directly in your browser using <code className="font-mono text-[11px]">DecompressionStream</code>.
              </p>
              <label
                htmlFor={`${tabIdPrefix}-file`}
                className="mt-4 inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl border border-border-strong bg-surface px-4 py-2 text-xs font-medium text-ink-primary transition-colors hover:border-indigo-accent/60 hover:bg-surface-elevated sm:text-sm"
              >
                <FileUp className="h-4 w-4 text-indigo-accent" aria-hidden="true" />
                Choose File
                <input
                  id={`${tabIdPrefix}-file`}
                  ref={fileInputRef}
                  type="file"
                  accept=".xml,.gz,.gzip,.csv,.tsv,.txt"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) await processFile(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </motion.div>
        )}

        {activeTab === "paste" && (
          <motion.div
            key="paste"
            id={`${tabIdPrefix}-panel-paste`}
            role="tabpanel"
            aria-labelledby={`${tabIdPrefix}-tab-paste`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            <form onSubmit={handlePasteSubmit} className="space-y-3">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`${tabIdPrefix}-paste`}
                  className="text-xs font-medium text-ink-secondary"
                >
                  Paste line-by-line titles (optional inline scores, brackets, or section headers like &ldquo;Dropped:&rdquo; / &ldquo;Plan to Watch:&rdquo;)
                </label>
                <textarea
                  id={`${tabIdPrefix}-paste`}
                  rows={6}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={SAMPLE_PASTE_PLACEHOLDER}
                  className="w-full resize-y rounded-xl border border-border-strong/80 bg-canvas p-3.5 font-mono text-xs leading-relaxed text-ink-primary placeholder:text-ink-secondary/55 focus:border-indigo-accent focus:outline-none sm:text-[13px]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setPasteText(SAMPLE_PASTE_PLACEHOLDER)}
                  className="text-xs font-medium text-ink-secondary transition-colors hover:text-indigo-accent"
                >
                  Insert example list
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-accent px-5 text-sm font-semibold text-[#0E1015] transition-opacity hover:opacity-92 disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Parse & Enrich List
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
