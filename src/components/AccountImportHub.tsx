"use client";

import { useCallback, useId, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  ExternalLink,
  FileUp,
  Link2,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  Zap,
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
  savedProfiles: ConnectedAccount[];
  oauthStatus: {
    mal: OAuthBadge | null;
    anilist: OAuthBadge | null;
    oauthConfigured: { mal: boolean; anilist: boolean };
  };
  isLoading: boolean;
  defaultCollapsed?: boolean;
  onSyncAniList: (username: string) => Promise<void>;
  onSyncMal: (username: string) => Promise<void>;
  onSwitchProfile: (profile: ConnectedAccount) => Promise<void>;
  onForgetProfile: (profile: ConnectedAccount) => void;
  onImportEntries: (entries: AnimeEntry[], sourceLabel: string) => Promise<void>;
  onLoadSample: () => Promise<void>;
  onResync: () => Promise<void>;
  onDisconnectOAuth: (provider: "mal" | "anilist") => Promise<void>;
  onNotify: (kind: "success" | "error" | "info", message: string) => void;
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
  savedProfiles,
  oauthStatus,
  isLoading,
  defaultCollapsed = false,
  onSyncAniList,
  onSyncMal,
  onSwitchProfile,
  onForgetProfile,
  onImportEntries,
  onLoadSample,
  onResync,
  onDisconnectOAuth,
  onNotify,
}: AccountImportHubProps) {
  const [expanded, setExpanded] = useState(!defaultCollapsed);
  const [activeTab, setActiveTab] = useState<HubTab>("connect");
  const [provider, setProvider] = useState<"mal" | "anilist">(
    connectedAccount?.provider ?? "mal"
  );
  const [username, setUsername] = useState(
    connectedAccount && !connectedAccount.username.includes("(Sample)")
      ? connectedAccount.username
      : ""
  );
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
      onNotify(
        "error",
        `Enter your ${provider === "anilist" ? "AniList" : "MyAnimeList"} username first.`
      );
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

  if (!expanded && connectedAccount) {
    const isReal = !connectedAccount.username.includes("(Sample)");
    const listUrl = isReal
      ? connectedAccount.provider === "anilist"
        ? `https://anilist.co/user/${encodeURIComponent(connectedAccount.username)}/animelist`
        : `https://myanimelist.net/animelist/${encodeURIComponent(connectedAccount.username)}`
      : undefined;

    return (
      <section className="re-hud-strip flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-red-500/40 bg-red-500/12 text-red-400">
            <Zap className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-red-400">
              {connectedAccount.provider === "mal" ? "MyAnimeList" : "AniList"} Connected
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-200 sm:text-sm">
              {listUrl ? (
                <a
                  href={listUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-white transition-colors hover:text-red-400"
                >
                  {connectedAccount.username}
                  <ExternalLink className="h-3 w-3 text-red-400" aria-hidden="true" />
                </a>
              ) : (
                <strong className="font-semibold text-white">{connectedAccount.username}</strong>
              )}
              <span className="text-zinc-400">· {connectedAccount.totalEntries} anime</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResync}
            disabled={busy}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-black/70 px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-red-500/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} aria-hidden="true" />
            Re-Sync
          </button>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/45 bg-red-500/12 px-3 text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/22"
          >
            Switch / Import
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="re-hud-strip rounded-xl p-5 sm:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <span className="re-section-bar" style={{ height: "18px" }} aria-hidden="true" />
            <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
              Connect Account or Import List
            </h2>
          </div>
          <p className="text-sm text-zinc-400">
            Authorize with MyAnimeList, sync by public username, drop an XML/CSV export, or paste your favorites.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {connectedAccount && defaultCollapsed && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-black/70 px-3 text-xs font-medium text-zinc-300 transition-colors hover:border-white/30 hover:text-white"
            >
              Hide
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onLoadSample}
            disabled={busy}
            className="re-skew inline-flex h-9 shrink-0 items-center justify-center bg-red-500/15 px-4 text-xs font-bold uppercase tracking-wider text-red-400 ring-1 ring-red-500/45 transition-colors hover:bg-red-500/25 disabled:opacity-50"
          >
            <span className="inline-flex items-center gap-1.5">
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Try Sample
            </span>
          </button>
        </div>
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
              <span>AniList: {oauthStatus.anilist.username}</span>
              <button
                type="button"
                onClick={() => onDisconnectOAuth("anilist")}
                aria-label="Disconnect AniList"
                className="text-ink-secondary hover:text-rose-accent"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          )}

          {oauthStatus.mal && (
            <div className="ml-auto flex items-center gap-1.5 rounded-full border border-indigo-accent/30 bg-indigo-accent/10 px-2.5 py-1 text-xs text-ink-primary">
              <span>MAL: {oauthStatus.mal.username}</span>
              <button
                type="button"
                onClick={() => onDisconnectOAuth("mal")}
                aria-label="Disconnect MyAnimeList"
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
            {/* Primary 1-Click OAuth2 Connect */}
            <div className="flex flex-col gap-3 rounded-xl border border-indigo-accent/25 bg-indigo-accent/8 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-accent/18 text-indigo-accent">
                  <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink-primary">
                    Sign in directly with MyAnimeList
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                    Opens the official MyAnimeList authorization page so you can click Allow and sync your full list (including private lists) in one step.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <a
                  href="/api/auth/mal"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-accent px-5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-92"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Connect MyAnimeList
                </a>
                {oauthStatus.oauthConfigured.anilist && (
                  <a
                    href="/api/auth/anilist"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border-strong bg-canvas px-4 text-sm font-medium text-ink-primary transition-colors hover:border-indigo-accent/60"
                  >
                    <ExternalLink className="h-4 w-4 text-indigo-accent" aria-hidden="true" />
                    Connect AniList
                  </a>
                )}
              </div>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3 text-[11px] font-mono uppercase tracking-wider text-ink-secondary">
              <span className="h-px flex-1 bg-border-muted" aria-hidden="true" />
              <span>or sync by public username</span>
              <span className="h-px flex-1 bg-border-muted" aria-hidden="true" />
            </div>

            {/* Instant Public Username Sync */}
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
                      ? "Enter any public MyAnimeList username…"
                      : "Enter any public AniList username…"
                  }
                  className="h-11 w-full rounded-xl border border-border-strong/80 bg-canvas px-4 text-sm text-ink-primary placeholder:text-ink-secondary/70 focus:border-indigo-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-11 min-w-[140px] items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface-elevated px-5 text-sm font-semibold text-ink-primary transition-colors hover:border-indigo-accent/60 hover:text-indigo-accent disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                Sync List
              </button>
            </form>

            {savedProfiles.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                  Recent profiles:
                </span>
                {savedProfiles.map((prof) => {
                  const isCurrent =
                    connectedAccount?.provider === prof.provider &&
                    connectedAccount?.username.toLowerCase() === prof.username.toLowerCase();
                  return (
                    <span
                      key={`${prof.provider}:${prof.username}`}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 transition-colors ${
                        isCurrent
                          ? "border-sage-accent/40 bg-sage-accent/10 text-sage-accent"
                          : "border-border-muted bg-canvas text-ink-secondary hover:border-border-strong hover:text-ink-primary"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setProvider(prof.provider);
                          setUsername(prof.username);
                          onSwitchProfile(prof);
                        }}
                        className="font-medium"
                      >
                        {prof.username}{" "}
                        <span className="font-mono text-[10px] uppercase opacity-80">
                          ({prof.provider})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onForgetProfile(prof)}
                        aria-label={`Forget saved profile ${prof.username}`}
                        className="ml-0.5 rounded px-1 text-ink-secondary hover:text-rose-accent"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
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
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-accent px-5 text-sm font-semibold text-white transition-opacity hover:opacity-92 disabled:opacity-50"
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
