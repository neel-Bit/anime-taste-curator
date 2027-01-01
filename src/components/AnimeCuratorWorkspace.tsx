"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Clapperboard, Compass, Shield, Sparkles } from "lucide-react";
import { AccountImportHub } from "./AccountImportHub";
import { AmbientHeader } from "./AmbientHeader";
import { AnimeDetailDialog } from "./AnimeDetailDialog";
import { ApiKeyDialog } from "./ApiKeyDialog";
import { RecommendationFeed } from "./RecommendationFeed";
import { TasteProfileDrawer } from "./TasteProfileDrawer";
import { TasteSnapshotBar } from "./TasteSnapshotBar";
import { ToastStack, type ToastItem } from "./ToastStack";
import { SAMPLE_ENTRIES, SAMPLE_PROFILE_NAME } from "@/lib/sample-profile";
import { buildTasteProfile } from "@/lib/taste";
import type {
  AnimeEntry,
  AnimeMetadata,
  ConnectedAccount,
  ProviderConfig,
  RecommendationItem,
  RecommendationResponse,
  TasteSettings,
} from "@/lib/types";

const STORAGE_PROVIDER_KEY = "kura_provider_config_v1";
const STORAGE_ACCOUNT_KEY = "kura_connected_account_v1";

const DEFAULT_PROVIDER: ProviderConfig = {
  provider: "gemini",
  geminiModel: "gemini-helium",
  openaiModel: "gpt-4o-mini",
};

const DEFAULT_SETTINGS: TasteSettings = {
  hiddenGemMode: false,
  staffStudioWeighting: true,
  recentMoodWeight: 0.65,
  exclusions: [],
  maxEpisodes: null,
  vibePrompt: "",
};

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  mal_not_configured:
    "MyAnimeList OAuth is not configured on this server yet. Use instant public username sync, XML import, or add MAL_CLIENT_ID / MAL_CLIENT_SECRET.",
  anilist_not_configured:
    "AniList OAuth is not configured on this server yet. Instant public AniList username sync works with zero API keys!",
  mal_state_mismatch: "MyAnimeList sign-in state expired. Please try connecting again.",
  anilist_state_mismatch: "AniList sign-in state expired. Please try connecting again.",
  mal_token_exchange_failed: "Could not complete MyAnimeList OAuth token exchange.",
  anilist_token_exchange_failed: "Could not complete AniList OAuth token exchange.",
};

export function AnimeCuratorWorkspace() {
  const [entries, setEntries] = useState<AnimeEntry[]>([]);
  const [connectedAccount, setConnectedAccount] = useState<ConnectedAccount | null>(null);
  const [settings, setSettings] = useState<TasteSettings>(DEFAULT_SETTINGS);
  const [providerConfig, setProviderConfig] = useState<ProviderConfig>(DEFAULT_PROVIDER);

  const [recommendations, setRecommendations] = useState<RecommendationResponse | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [tasteDrawerOpen, setTasteDrawerOpen] = useState(false);
  const [apiKeyOpen, setApiKeyOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<RecommendationItem | null>(null);

  const [oauthStatus, setOauthStatus] = useState<{
    mal: { username: string; avatarUrl?: string } | null;
    anilist: { username: string; avatarUrl?: string } | null;
    oauthConfigured: { mal: boolean; anilist: boolean };
  }>({
    mal: null,
    anilist: null,
    oauthConfigured: { mal: false, anilist: false },
  });
  const [serverCapabilities, setServerCapabilities] = useState({
    hasGeminiKey: false,
    hasMalClientId: false,
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const feedAnchorRef = useRef<HTMLDivElement | null>(null);

  const notify = useCallback((kind: ToastItem["kind"], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Derived Taste Profile (updates live as user edits appeal notes or mood weight)
  const tasteProfile = useMemo(
    () => buildTasteProfile(entries, settings.recentMoodWeight),
    [entries, settings.recentMoodWeight]
  );

  // Hydrate persisted provider config & account badge after mount (SSR-safe)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedProvider = localStorage.getItem(STORAGE_PROVIDER_KEY);
        if (savedProvider) {
          setProviderConfig({ ...DEFAULT_PROVIDER, ...JSON.parse(savedProvider) });
        }
        const savedAccount = localStorage.getItem(STORAGE_ACCOUNT_KEY);
        if (savedAccount) {
          const parsed = JSON.parse(savedAccount) as ConnectedAccount;
          if (parsed?.username && parsed?.provider) {
            setConnectedAccount(parsed);
          }
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const saveProviderConfig = useCallback(
    (next: ProviderConfig) => {
      setProviderConfig(next);
      try {
        localStorage.setItem(STORAGE_PROVIDER_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      notify("success", "API key settings saved locally in your browser.");
    },
    [notify]
  );

  const clearProviderConfig = useCallback(() => {
    setProviderConfig(DEFAULT_PROVIDER);
    try {
      localStorage.removeItem(STORAGE_PROVIDER_KEY);
    } catch {
      // ignore
    }
    notify("info", "Cleared saved browser API keys.");
  }, [notify]);

  const persistAccount = useCallback((acc: ConnectedAccount | null) => {
    setConnectedAccount(acc);
    try {
      if (acc) localStorage.setItem(STORAGE_ACCOUNT_KEY, JSON.stringify(acc));
      else localStorage.removeItem(STORAGE_ACCOUNT_KEY);
    } catch {
      // ignore
    }
  }, []);

  const enrichEntriesInPlace = useCallback(async (rawEntries: AnimeEntry[]) => {
    try {
      const res = await fetch("/api/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: rawEntries.map((e) => ({
            key: e.key,
            malId: e.malId,
            anilistId: e.anilistId,
            title: e.title,
            status: e.status,
            score: e.score,
          })),
        }),
      });
      if (!res.ok) return rawEntries;
      const data = (await res.json()) as { metadataByKey?: Record<string, AnimeMetadata> };
      const map = data.metadataByKey ?? {};
      return rawEntries.map((e) => {
        const enriched = map[e.key];
        if (!enriched) return e;
        return {
          ...e,
          anilistId: enriched.anilistId ?? e.anilistId,
          malId: enriched.malId ?? e.malId,
          metadata: {
            ...e.metadata,
            ...enriched,
            coverImage: enriched.coverImage || e.metadata?.coverImage,
            staff: enriched.staff?.length ? enriched.staff : e.metadata?.staff ?? [],
            tags: enriched.tags?.length ? enriched.tags : e.metadata?.tags ?? [],
            studios: enriched.studios?.length ? enriched.studios : e.metadata?.studios ?? [],
          },
        };
      });
    } catch {
      return rawEntries;
    }
  }, []);

  const runCuration = useCallback(
    async (
      targetEntries: AnimeEntry[] = entries,
      targetSettings: TasteSettings = settings,
      scrollToFeed = true
    ) => {
      if (targetEntries.length === 0) {
        notify("error", "Connect an account or import a list before curating recommendations.");
        return;
      }
      setIsGenerating(true);
      try {
        const res = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entries: targetEntries,
            settings: targetSettings,
            provider: {
              mode: providerConfig.provider,
              geminiApiKey: providerConfig.geminiApiKey,
              geminiModel: providerConfig.geminiModel,
              openaiBaseUrl: providerConfig.openaiBaseUrl,
              openaiApiKey: providerConfig.openaiApiKey,
              openaiModel: providerConfig.openaiModel,
            },
          }),
        });
        const rawText = await res.text();
        let data: Partial<RecommendationResponse> & { error?: string } = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          throw new Error(
            res.ok
              ? "Received an unexpected non-JSON response from /api/recommend."
              : `Curation request failed (HTTP ${res.status}): ${rawText.slice(0, 120) || res.statusText}`
          );
        }
        if (!res.ok) {
          throw new Error(data.error || `Failed to generate recommendations (HTTP ${res.status}).`);
        }
        const recPayload = data as RecommendationResponse;
        setRecommendations(recPayload);
        notify(
          "success",
          `Curated ${recPayload.recommendations.length} personalized picks.`
        );
        if (scrollToFeed) {
          setTimeout(() => {
            feedAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 120);
        }
      } catch (err) {
        notify("error", err instanceof Error ? err.message : "Could not generate picks.");
      } finally {
        setIsGenerating(false);
      }
    },
    [entries, settings, providerConfig, notify]
  );

  const handleSyncAniList = useCallback(
    async (username: string) => {
      setIsSyncing(true);
      try {
        const res = await fetch("/api/sync/anilist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username }),
        });
        const rawText = await res.text();
        let data: { entries?: AnimeEntry[]; account?: ConnectedAccount; error?: string } = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          throw new Error(`AniList sync failed (HTTP ${res.status}): ${rawText.slice(0, 120)}`);
        }
        if (!res.ok || !data.account) throw new Error(data.error || "AniList sync failed.");

        const syncedEntries = data.entries ?? [];
        setEntries(syncedEntries);
        persistAccount(data.account);
        setRecommendations(null);
        notify(
          "success",
          `Synced ${syncedEntries.length} anime from AniList user "${data.account.username}".`
        );
      } catch (err) {
        notify("error", err instanceof Error ? err.message : "AniList sync failed.");
      } finally {
        setIsSyncing(false);
      }
    },
    [notify, persistAccount]
  );

  const handleSyncMal = useCallback(
    async (username: string) => {
      setIsSyncing(true);
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (providerConfig.malClientId?.trim()) {
          headers["x-mal-client-id"] = providerConfig.malClientId.trim();
        }
        const res = await fetch("/api/sync/mal", {
          method: "POST",
          headers,
          body: JSON.stringify({ username, enrichMetadata: true }),
        });
        const rawText = await res.text();
        let data: { entries?: AnimeEntry[]; account?: ConnectedAccount; error?: string; code?: string } = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          throw new Error(`MyAnimeList sync failed (HTTP ${res.status}): ${rawText.slice(0, 120)}`);
        }
        if (!res.ok || !data.account) {
          if (data.code === "MISSING_MAL_CLIENT_ID") {
            setApiKeyOpen(true);
          }
          throw new Error(data.error || "MyAnimeList sync failed.");
        }

        const syncedEntries = data.entries ?? [];
        setEntries(syncedEntries);
        persistAccount(data.account);
        setRecommendations(null);
        notify(
          "success",
          `Synced ${syncedEntries.length} anime from MyAnimeList user "${data.account.username}".`
        );
      } catch (err) {
        notify("error", err instanceof Error ? err.message : "MyAnimeList sync failed.");
      } finally {
        setIsSyncing(false);
      }
    },
    [notify, persistAccount, providerConfig.malClientId]
  );

  const handleImportEntries = useCallback(
    async (imported: AnimeEntry[], sourceLabel: string) => {
      setIsSyncing(true);
      setEntries(imported);
      persistAccount(null);
      setRecommendations(null);
      notify("info", `Parsed ${imported.length} entries from ${sourceLabel}. Enriching metadata…`);
      const enriched = await enrichEntriesInPlace(imported);
      setEntries(enriched);
      setIsSyncing(false);
      notify("success", `Ready! Extracted taste signals from ${enriched.length} entries.`);
    },
    [enrichEntriesInPlace, notify, persistAccount]
  );

  const handleLoadSample = useCallback(async () => {
    setIsSyncing(true);
    const cloned = SAMPLE_ENTRIES.map((e) => ({ ...e }));
    setEntries(cloned);
    persistAccount({
      provider: "mal",
      username: SAMPLE_PROFILE_NAME,
      authMode: "public",
      syncedAt: Date.now(),
      totalEntries: cloned.length,
    });
    notify("info", "Loaded sample MAL profile! Curating personalized picks…");
    setIsSyncing(false);
    await runCuration(cloned, settings, true);

    // Lightly enrich sample covers/trailers in background if live AniList is reachable
    enrichEntriesInPlace(cloned).then((enriched) => {
      setEntries((prev) => (prev.length === enriched.length ? enriched : prev));
    });
  }, [enrichEntriesInPlace, notify, persistAccount, runCuration, settings]);

  const handleResync = useCallback(async () => {
    if (!connectedAccount) return;
    if (connectedAccount.username === SAMPLE_PROFILE_NAME) {
      await handleLoadSample();
      return;
    }
    if (connectedAccount.provider === "anilist") {
      await handleSyncAniList(connectedAccount.username);
    } else {
      await handleSyncMal(connectedAccount.username);
    }
  }, [connectedAccount, handleLoadSample, handleSyncAniList, handleSyncMal]);

  const handleDisconnectOAuth = useCallback(
    async (provider: "mal" | "anilist") => {
      await fetch(`/api/auth/${provider}`, { method: "DELETE" });
      setOauthStatus((prev) => ({ ...prev, [provider]: null }));
      notify("info", `Disconnected ${provider === "mal" ? "MyAnimeList" : "AniList"} OAuth.`);
    },
    [notify]
  );

  const handleUpdateAppealNote = useCallback((key: string, note: string) => {
    setEntries((prev) =>
      prev.map((entry) => (entry.key === key ? { ...entry, appealNote: note } : entry))
    );
  }, []);

  // Load OAuth status & handle callback URL query params once on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/status");
        if (!res.ok || !active) return;
        const data = await res.json();
        setOauthStatus({
          mal: data.mal ?? null,
          anilist: data.anilist ?? null,
          oauthConfigured: data.oauthConfigured ?? { mal: false, anilist: false },
        });
        setServerCapabilities({
          hasGeminiKey: Boolean(data.serverCapabilities?.hasGeminiKey),
          hasMalClientId: Boolean(data.serverCapabilities?.hasMalClientId),
        });

        const params = new URLSearchParams(window.location.search);
        const authErr = params.get("auth_error");
        const connected = params.get("connected");

        if (authErr) {
          notify("info", AUTH_ERROR_MESSAGES[authErr] ?? `Auth notice: ${authErr}`);
          window.history.replaceState({}, "", window.location.pathname);
        } else if (connected === "anilist" && data.anilist?.username) {
          window.history.replaceState({}, "", window.location.pathname);
          await handleSyncAniList(data.anilist.username);
        } else if (connected === "mal" && data.mal?.username) {
          window.history.replaceState({}, "", window.location.pathname);
          await handleSyncMal(data.mal.username);
        }
      } catch {
        // ignore network errors on mount
      }
    })();
    return () => {
      active = false;
    };
  }, [handleSyncAniList, handleSyncMal, notify]);

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Calm ambient top wash */}
      <div
        className="ambient-backdrop ambient-drift pointer-events-none fixed inset-x-0 top-0 -z-10 h-[560px]"
        aria-hidden="true"
      />

      <AmbientHeader
        connectedAccount={connectedAccount}
        entryCount={entries.length}
        isSyncing={isSyncing}
        hasServerGeminiKey={serverCapabilities.hasGeminiKey}
        providerConfig={providerConfig}
        onResync={handleResync}
        onOpenTasteDrawer={() => setTasteDrawerOpen(true)}
        onOpenApiKeyModal={() => setApiKeyOpen(true)}
      />

      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 pb-20 pt-8 sm:px-6 sm:pt-12 lg:px-8"
      >
        {/* Editorial Hero */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-3xl space-y-4"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-accent/25 bg-indigo-accent/10 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-indigo-accent">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Two-Stage Hybrid Curation
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-primary sm:text-5xl sm:leading-[1.12]">
            Find your next unforgettable anime — not just the top ten.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-ink-secondary">
            Kura cross-references directors, series composers, studios, and community tags from your 8+/10 favorites against your dropped patterns to curate both your Plan-to-Watch backlog and fresh discoveries.
          </p>
        </motion.section>

        {/* Hub */}
        <AccountImportHub
          connectedAccount={connectedAccount}
          oauthStatus={oauthStatus}
          malClientId={providerConfig.malClientId}
          hasServerMalClientId={serverCapabilities.hasMalClientId}
          isLoading={isSyncing || isGenerating}
          onSyncAniList={handleSyncAniList}
          onSyncMal={handleSyncMal}
          onImportEntries={handleImportEntries}
          onLoadSample={handleLoadSample}
          onResync={handleResync}
          onDisconnectOAuth={handleDisconnectOAuth}
          onNotify={notify}
          onOpenApiKeyModal={() => setApiKeyOpen(true)}
        />

        {/* Snapshot Bar (visible once list is loaded) */}
        {entries.length > 0 && (
          <TasteSnapshotBar
            profile={tasteProfile}
            settings={settings}
            isGenerating={isGenerating}
            onToggleHiddenGem={() =>
              setSettings((prev) => ({ ...prev, hiddenGemMode: !prev.hiddenGemMode }))
            }
            onOpenTasteDrawer={() => setTasteDrawerOpen(true)}
            onGenerate={() => runCuration(entries, settings, true)}
          />
        )}

        {/* Feature Overview Cards (empty state before loading a list) */}
        {entries.length === 0 && (
          <section
            aria-label="How Kura works"
            className="grid gap-4 pt-2 md:grid-cols-3"
          >
            {[
              {
                icon: Clapperboard,
                title: "Staff & Studio Lineage",
                desc: "Weights shared directors, series composers, original creators, and animation studios from your 8+/10 favorites — never generic genre soup.",
                accent: "text-indigo-accent bg-indigo-accent/10 border-indigo-accent/20",
              },
              {
                icon: Compass,
                title: "Zero-Duplicate Discovery",
                desc: "Strictly excludes every MAL/AniList ID and normalized title across Completed, Watching, PTW, Dropped, and On-Hold when hunting fresh picks.",
                accent: "text-amber-accent bg-amber-accent/10 border-amber-accent/20",
              },
              {
                icon: Shield,
                title: "Honest Caveats & Control",
                desc: "Every recommendation names a concrete reason it fits and one honest caveat drawn from your dropped or low-rated patterns.",
                accent: "text-sage-accent bg-sage-accent/10 border-sage-accent/20",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-border-muted bg-surface/65 p-5"
                >
                  <div
                    className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl border ${card.accent}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h2 className="font-display text-base font-semibold text-ink-primary">
                    {card.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </section>
        )}

        {/* Recommendation Feed */}
        <div ref={feedAnchorRef} className="scroll-mt-20">
          {recommendations && (
            <RecommendationFeed
              data={recommendations}
              vibePrompt={settings.vibePrompt ?? ""}
              maxEpisodes={settings.maxEpisodes ?? null}
              isRegenerating={isGenerating}
              onChangeVibePrompt={(val) =>
                setSettings((prev) => ({ ...prev, vibePrompt: val }))
              }
              onChangeMaxEpisodes={(val) =>
                setSettings((prev) => ({ ...prev, maxEpisodes: val }))
              }
              onRefine={() => runCuration(entries, settings, false)}
              onInspect={(item) => setSelectedItem(item)}
              onNotify={notify}
              onOpenApiKeyModal={() => setApiKeyOpen(true)}
            />
          )}
        </div>
      </main>

      <footer className="border-t border-border-muted/70 bg-canvas/70">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-ink-secondary sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>
            <strong className="font-medium text-ink-primary">Kura</strong> · Eye-comfort anime curation powered by AniList GraphQL, MyAnimeList v2, Jikan v4 & Google Gemini.
          </p>
          <p className="font-mono text-[11px]">
            No tracking · API keys stay in browser localStorage
          </p>
        </div>
      </footer>

      {/* Native <dialog> Modals & Drawer */}
      <TasteProfileDrawer
        open={tasteDrawerOpen}
        onClose={() => setTasteDrawerOpen(false)}
        favorites={tasteProfile.favorites}
        dislikes={tasteProfile.dislikes}
        settings={settings}
        onUpdateSettings={setSettings}
        onUpdateAppealNote={handleUpdateAppealNote}
        onApplyAndCurate={() => runCuration(entries, settings, true)}
      />

      <AnimeDetailDialog
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />

      <ApiKeyDialog
        key={`${apiKeyOpen}-${providerConfig.provider}-${providerConfig.geminiModel ?? ""}`}
        open={apiKeyOpen}
        onClose={() => setApiKeyOpen(false)}
        config={providerConfig}
        hasServerGeminiKey={serverCapabilities.hasGeminiKey}
        hasServerMalClientId={serverCapabilities.hasMalClientId}
        onSave={saveProviderConfig}
        onClear={clearProviderConfig}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
