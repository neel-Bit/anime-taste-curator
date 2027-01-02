"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clapperboard, Compass, Shield } from "lucide-react";
import { AccountImportHub } from "./AccountImportHub";
import { AmbientHeader } from "./AmbientHeader";
import { AnimeDetailDialog } from "./AnimeDetailDialog";
import { CustomPtwModal } from "./CustomPtwModal";
import { LeftIconRail } from "./LeftIconRail";
import { RecommendationFeed } from "./RecommendationFeed";
import { SpotlightHero } from "./SpotlightHero";
import { TasteProfileDrawer } from "./TasteProfileDrawer";
import { TasteSnapshotBar } from "./TasteSnapshotBar";
import { ToastStack, type ToastItem } from "./ToastStack";
import { ANIME_MASCOTS } from "@/lib/mascots";
import { SAMPLE_ENTRIES, SAMPLE_PROFILE_NAME } from "@/lib/sample-profile";
import { buildTasteProfile } from "@/lib/taste";
import type {
  AnimeEntry,
  AnimeMetadata,
  ConnectedAccount,
  RecommendationItem,
  RecommendationResponse,
  TasteSettings,
} from "@/lib/types";

const STORAGE_ACCOUNT_KEY = "kura_connected_account_v1";
const STORAGE_PROFILES_KEY = "kura_saved_profiles_v1";
const STORAGE_ENTRIES_KEY = "kura_entries_v3";
const STORAGE_SETTINGS_KEY = "kura_settings_v2";
const STORAGE_RECS_KEY = "kura_recommendations_v6";
const STORAGE_MASCOT_KEY = "kura_mascot_id_v1";

const DEFAULT_SETTINGS: TasteSettings = {
  hiddenGemMode: false,
  staffStudioWeighting: true,
  recentMoodWeight: 0.65,
  minPositiveScore: 6,
  exclusions: [],
  maxEpisodes: null,
  vibePrompt: "",
  selectedGenres: [],
};

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  mal_access_denied: "MyAnimeList authorization was cancelled.",
  mal_secret_required:
    "MyAnimeList asked for MAL_CLIENT_SECRET during token exchange. Add MAL_CLIENT_SECRET in Vercel Environment Variables (from your MAL app config), or use instant public username sync right below.",
  mal_state_mismatch: "MyAnimeList sign-in session expired. Please try clicking Connect MyAnimeList again.",
  mal_token_exchange_failed:
    "Could not finish MyAnimeList sign-in. Double-check your MAL app redirect URL matches /api/auth/mal/callback.",
  anilist_not_configured:
    "AniList OAuth is not configured on this server. Instant public AniList username sync works without sign-in!",
  anilist_state_mismatch: "AniList sign-in state expired. Please try connecting again.",
  anilist_token_exchange_failed: "Could not complete AniList OAuth token exchange.",
};

/** Compact entries before saving to localStorage so large lists stay under quota. */
function compactEntriesForStorage(list: AnimeEntry[]): AnimeEntry[] {
  return list.map((e) => ({
    ...e,
    metadata: e.metadata
      ? {
          ...e.metadata,
          synopsis: undefined,
          bannerImage: undefined,
          tags: (e.metadata.tags ?? []).slice(0, 8),
          staff: (e.metadata.staff ?? []).slice(0, 6),
        }
      : undefined,
  }));
}

function safeSetStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/privacy-mode errors gracefully
  }
}

export function AnimeCuratorWorkspace() {
  const [entries, setEntries] = useState<AnimeEntry[]>([]);
  const [connectedAccount, setConnectedAccount] = useState<ConnectedAccount | null>(null);
  const [savedProfiles, setSavedProfiles] = useState<ConnectedAccount[]>([]);
  const [settings, setSettings] = useState<TasteSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);

  const [recommendations, setRecommendations] = useState<RecommendationResponse | null>(null);
  const [customPtwEntries, setCustomPtwEntries] = useState<AnimeEntry[]>([]);
  const [customPtwOnly, setCustomPtwOnly] = useState(false);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [tasteDrawerOpen, setTasteDrawerOpen] = useState(false);
  const [customPtwOpen, setCustomPtwOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<RecommendationItem | null>(null);
  const [mascotId, setMascotId] = useState<string>(ANIME_MASCOTS[0].id);

  const activeMascot = useMemo(
    () => ANIME_MASCOTS.find((m) => m.id === mascotId) ?? ANIME_MASCOTS[0],
    [mascotId]
  );

  const handleSelectMascot = useCallback((id: string) => {
    setMascotId(id);
    safeSetStorage(STORAGE_MASCOT_KEY, id);
  }, []);

  const handleCycleMascot = useCallback(() => {
    const idx = ANIME_MASCOTS.findIndex((m) => m.id === mascotId);
    const next = ANIME_MASCOTS[(idx + 1) % ANIME_MASCOTS.length];
    handleSelectMascot(next.id);
  }, [handleSelectMascot, mascotId]);

  const [oauthStatus, setOauthStatus] = useState<{
    mal: { username: string; avatarUrl?: string } | null;
    anilist: { username: string; avatarUrl?: string } | null;
    oauthConfigured: { mal: boolean; anilist: boolean };
  }>({
    mal: null,
    anilist: null,
    oauthConfigured: { mal: true, anilist: false },
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const feedAnchorRef = useRef<HTMLDivElement | null>(null);
  const curateAbortRef = useRef<AbortController | null>(null);
  const curateSeqRef = useRef(0);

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

  // Derived Taste Profile (includes 6+/10 anime by default!)
  const tasteProfile = useMemo(
    () => buildTasteProfile(entries, settings.recentMoodWeight, settings.minPositiveScore),
    [entries, settings.recentMoodWeight, settings.minPositiveScore]
  );

  // Hydrate remembered MAL/AniList profile, entries, settings & last picks on reload (SSR-safe)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedMascotRaw = localStorage.getItem(STORAGE_MASCOT_KEY);
        if (savedMascotRaw) {
          const parsedMascot = JSON.parse(savedMascotRaw) as string;
          if (ANIME_MASCOTS.some((m) => m.id === parsedMascot)) {
            setMascotId(parsedMascot);
          }
        }
        const savedAccountRaw = localStorage.getItem(STORAGE_ACCOUNT_KEY);
        if (savedAccountRaw) {
          const parsed = JSON.parse(savedAccountRaw) as ConnectedAccount;
          if (parsed?.username && parsed?.provider) {
            setConnectedAccount(parsed);
          }
        }
        const savedProfilesRaw = localStorage.getItem(STORAGE_PROFILES_KEY);
        if (savedProfilesRaw) {
          const parsed = JSON.parse(savedProfilesRaw) as ConnectedAccount[];
          if (Array.isArray(parsed)) setSavedProfiles(parsed.slice(0, 6));
        }
        const savedSettingsRaw = localStorage.getItem(STORAGE_SETTINGS_KEY);
        if (savedSettingsRaw) {
          const parsed = JSON.parse(savedSettingsRaw) as Partial<TasteSettings>;
          setSettings({ ...DEFAULT_SETTINGS, ...parsed });
        }
        const savedEntriesRaw = localStorage.getItem(STORAGE_ENTRIES_KEY);
        if (savedEntriesRaw) {
          const parsed = JSON.parse(savedEntriesRaw) as AnimeEntry[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setEntries(parsed);
          }
        }
        const savedRecsRaw = localStorage.getItem(STORAGE_RECS_KEY);
        if (savedRecsRaw) {
          const parsed = JSON.parse(savedRecsRaw) as RecommendationResponse;
          if (parsed?.recommendations) {
            setRecommendations({ ...parsed, sequels: parsed.sequels ?? [] });
          }
        }
      } catch {
        // ignore storage errors
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Keep settings persisted whenever user tunes toggles/notes/prompt
  useEffect(() => {
    if (!hydrated) return;
    safeSetStorage(STORAGE_SETTINGS_KEY, settings);
  }, [hydrated, settings]);

  const persistAccountAndHistory = useCallback((acc: ConnectedAccount | null) => {
    setConnectedAccount(acc);
    if (acc) {
      safeSetStorage(STORAGE_ACCOUNT_KEY, acc);
      if (!acc.username.includes("(Sample)")) {
        setSavedProfiles((prev) => {
          const filtered = prev.filter(
            (p) =>
              !(
                p.provider === acc.provider &&
                p.username.toLowerCase() === acc.username.toLowerCase()
              )
          );
          const next = [acc, ...filtered].slice(0, 6);
          safeSetStorage(STORAGE_PROFILES_KEY, next);
          return next;
        });
      }
    } else {
      try {
        localStorage.removeItem(STORAGE_ACCOUNT_KEY);
      } catch {
        // ignore
      }
    }
  }, []);

  const persistEntries = useCallback((nextEntries: AnimeEntry[]) => {
    setEntries(nextEntries);
    if (nextEntries.length > 0) {
      safeSetStorage(STORAGE_ENTRIES_KEY, compactEntriesForStorage(nextEntries));
    } else {
      try {
        localStorage.removeItem(STORAGE_ENTRIES_KEY);
      } catch {
        // ignore
      }
    }
  }, []);

  const persistRecommendations = useCallback((next: RecommendationResponse | null) => {
    setRecommendations(next);
    if (next) {
      safeSetStorage(STORAGE_RECS_KEY, next);
    } else {
      try {
        localStorage.removeItem(STORAGE_RECS_KEY);
      } catch {
        // ignore
      }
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
            isCustomPtw: e.isCustomPtw,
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
      scrollToFeed = true,
      opts?: { customPtwEntries?: AnimeEntry[]; customPtwOnly?: boolean }
    ): Promise<boolean> => {
      if (targetEntries.length === 0) {
        notify("error", "Connect an account or import a list before curating recommendations.");
        return false;
      }
      // Abort any previous in-flight curation call and track sequence ID
      curateAbortRef.current?.abort();
      const controller = new AbortController();
      curateAbortRef.current = controller;
      const reqId = ++curateSeqRef.current;
      const timeoutId = setTimeout(() => controller.abort(), 45000);

      setIsGenerating(true);
      const effectiveCustomPtw = opts?.customPtwEntries ?? customPtwEntries;
      const effectiveCustomOnly = opts?.customPtwOnly ?? customPtwOnly;

      try {
        const res = await fetch("/api/recommend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            entries: targetEntries,
            customPtwEntries: effectiveCustomPtw.length > 0 ? effectiveCustomPtw : undefined,
            customPtwOnly: effectiveCustomOnly,
            settings: targetSettings,
          }),
        });
        const rawText = await res.text();
        if (reqId !== curateSeqRef.current) return false;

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
        persistRecommendations(recPayload);
        notify(
          "success",
          recPayload.customPtwOnly
            ? `Ranked ${recPayload.ptwPicks.length} anime from your custom Plan-to-Watch list.`
            : recPayload.activeFilters?.length
            ? `Refined ${recPayload.recommendations.length} picks (${recPayload.activeFilters.join(", ")}).`
            : `Curated ${recPayload.recommendations.length} personalized picks.`
        );
        if (scrollToFeed) {
          setTimeout(() => {
            feedAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 120);
        }
        return true;
      } catch (err) {
        if (reqId !== curateSeqRef.current) return false;
        const isAbort = err instanceof DOMException && err.name === "AbortError";
        notify(
          "error",
          isAbort
            ? "Request timed out while contacting AniList. Please try a shorter list or try again."
            : err instanceof Error
            ? err.message
            : "Could not generate picks."
        );
        return false;
      } finally {
        clearTimeout(timeoutId);
        if (reqId === curateSeqRef.current) {
          setIsGenerating(false);
        }
      }
    },
    [entries, settings, customPtwEntries, customPtwOnly, notify, persistRecommendations]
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
        persistEntries(syncedEntries);
        persistAccountAndHistory(data.account);
        setCustomPtwEntries([]);
        setCustomPtwOnly(false);
        persistRecommendations(null);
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
    [notify, persistAccountAndHistory, persistEntries, persistRecommendations]
  );

  const handleSyncMal = useCallback(
    async (username: string) => {
      setIsSyncing(true);
      try {
        const res = await fetch("/api/sync/mal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, enrichMetadata: true }),
        });
        const rawText = await res.text();
        let data: { entries?: AnimeEntry[]; account?: ConnectedAccount; error?: string } = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          throw new Error(`MyAnimeList sync failed (HTTP ${res.status}): ${rawText.slice(0, 120)}`);
        }
        if (!res.ok || !data.account) {
          throw new Error(data.error || "MyAnimeList sync failed.");
        }

        const syncedEntries = data.entries ?? [];
        persistEntries(syncedEntries);
        persistAccountAndHistory(data.account);
        setCustomPtwEntries([]);
        setCustomPtwOnly(false);
        persistRecommendations(null);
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
    [notify, persistAccountAndHistory, persistEntries, persistRecommendations]
  );

  const handleSwitchProfile = useCallback(
    async (prof: ConnectedAccount) => {
      if (prof.provider === "anilist") {
        await handleSyncAniList(prof.username);
      } else {
        await handleSyncMal(prof.username);
      }
    },
    [handleSyncAniList, handleSyncMal]
  );

  const handleForgetProfile = useCallback(
    (prof: ConnectedAccount) => {
      setSavedProfiles((prev) => {
        const next = prev.filter(
          (p) =>
            !(
              p.provider === prof.provider &&
              p.username.toLowerCase() === prof.username.toLowerCase()
            )
        );
        safeSetStorage(STORAGE_PROFILES_KEY, next);
        return next;
      });
      if (
        connectedAccount?.provider === prof.provider &&
        connectedAccount?.username.toLowerCase() === prof.username.toLowerCase()
      ) {
        persistAccountAndHistory(null);
        persistEntries([]);
        persistRecommendations(null);
      }
      notify("info", `Removed saved profile "${prof.username}".`);
    },
    [connectedAccount, notify, persistAccountAndHistory, persistEntries, persistRecommendations]
  );

  const handleImportEntries = useCallback(
    async (imported: AnimeEntry[], sourceLabel: string) => {
      setIsSyncing(true);
      persistEntries(imported);
      persistAccountAndHistory(null);
      setCustomPtwEntries([]);
      setCustomPtwOnly(false);
      persistRecommendations(null);
      notify("info", `Parsed ${imported.length} entries from ${sourceLabel}. Enriching metadata…`);
      const enriched = await enrichEntriesInPlace(imported);
      persistEntries(enriched);
      setIsSyncing(false);
      notify("success", `Ready! Extracted taste signals from ${enriched.length} entries.`);
    },
    [enrichEntriesInPlace, notify, persistAccountAndHistory, persistEntries, persistRecommendations]
  );

  const handleRankCustomPtw = useCallback(
    async (ptwList: AnimeEntry[], onlyCustom: boolean): Promise<boolean> => {
      setCustomPtwEntries(ptwList);
      setCustomPtwOnly(onlyCustom);
      notify(
        "info",
        `Ranking ${ptwList.length} custom Plan-to-Watch ${ptwList.length === 1 ? "title" : "titles"} against your history…`
      );
      return runCuration(entries, settings, true, {
        customPtwEntries: ptwList,
        customPtwOnly: onlyCustom,
      });
    },
    [entries, notify, runCuration, settings]
  );

  const handleClearCustomPtw = useCallback(async () => {
    setCustomPtwEntries([]);
    setCustomPtwOnly(false);
    await runCuration(entries, settings, false, {
      customPtwEntries: [],
      customPtwOnly: false,
    });
  }, [entries, runCuration, settings]);

  const handleClearRefine = useCallback(async () => {
    const nextSettings: TasteSettings = {
      ...settings,
      vibePrompt: "",
      maxEpisodes: null,
      selectedGenres: [],
    };
    setSettings(nextSettings);
    await runCuration(entries, nextSettings, false);
  }, [entries, runCuration, settings]);

  const handleLoadSample = useCallback(async () => {
    setIsSyncing(true);
    const cloned = SAMPLE_ENTRIES.map((e) => ({ ...e }));
    persistEntries(cloned);
    persistAccountAndHistory({
      provider: "mal",
      username: SAMPLE_PROFILE_NAME,
      authMode: "public",
      syncedAt: Date.now(),
      totalEntries: cloned.length,
    });
    setCustomPtwEntries([]);
    setCustomPtwOnly(false);
    notify("info", "Loaded sample MAL profile! Curating personalized picks…");
    setIsSyncing(false);
    await runCuration(cloned, settings, true, { customPtwEntries: [], customPtwOnly: false });

    enrichEntriesInPlace(cloned).then((enriched) => {
      persistEntries(enriched);
    });
  }, [enrichEntriesInPlace, notify, persistAccountAndHistory, persistEntries, runCuration, settings]);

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
      notify("info", `Disconnected ${provider === "mal" ? "MyAnimeList" : "AniList"}.`);
    },
    [notify]
  );

  const handleUpdateAppealNote = useCallback(
    (key: string, note: string) => {
      setEntries((prev) => {
        const next = prev.map((entry) =>
          entry.key === key ? { ...entry, appealNote: note } : entry
        );
        safeSetStorage(STORAGE_ENTRIES_KEY, compactEntriesForStorage(next));
        return next;
      });
    },
    []
  );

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
          oauthConfigured: data.oauthConfigured ?? { mal: true, anilist: false },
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
        } else {
          // Self-heal stale pre-v3 MAL caches (which missed gray/R+ watched entries via nsfw=false)
          const savedAccountRaw = localStorage.getItem(STORAGE_ACCOUNT_KEY);
          if (savedAccountRaw) {
            const parsed = JSON.parse(savedAccountRaw) as ConnectedAccount;
            if (
              parsed?.provider === "mal" &&
              parsed.username &&
              !parsed.username.includes("(Sample)") &&
              parsed.syncVersion !== 3
            ) {
              notify("info", `Refreshing full watch history for ${parsed.username} to exclude all watched titles…`);
              await handleSyncMal(parsed.username);
            }
          }
        }
      } catch {
        // ignore network errors on mount
      }
    })();
    return () => {
      active = false;
    };
  }, [handleSyncAniList, handleSyncMal, notify]);

  const scrollToSync = () =>
    document.getElementById("sync-hub")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="relative flex min-h-screen flex-col bg-black">
      <AmbientHeader
        connectedAccount={connectedAccount}
        entryCount={entries.length}
        isSyncing={isSyncing}
        isGenerating={isGenerating}
        onResync={handleResync}
        onOpenTasteDrawer={() => setTasteDrawerOpen(true)}
        onPrimaryAction={() => runCuration(entries, settings, true)}
        onOpenSync={scrollToSync}
      />

      <LeftIconRail
        hasEntries={entries.length > 0}
        hasRecommendations={Boolean(recommendations)}
        onGoTop={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        onOpenSync={scrollToSync}
        onGoFeed={() => feedAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
        onOpenRankPtw={() => setCustomPtwOpen(true)}
        onCycleMascot={handleCycleMascot}
        onOpenTasteDrawer={() => setTasteDrawerOpen(true)}
      />

      {/* Main Content offset cleanly right of the slim left rail on md+ */}
      <main id="main-content" className="flex-1 md:pl-14">
        {/* Full-bleed Widescreen Spotlight Hero */}
        <SpotlightHero
          recommendations={recommendations?.recommendations ?? []}
          hasEntries={entries.length > 0}
          mascot={activeMascot}
          onSelectMascot={handleSelectMascot}
          onCycleMascot={handleCycleMascot}
          onInspect={(item) => setSelectedItem(item)}
          onPrimaryCta={() =>
            entries.length > 0 ? runCuration(entries, settings, true) : handleLoadSample()
          }
          onSecondaryCta={() =>
            entries.length > 0 ? setCustomPtwOpen(true) : scrollToSync()
          }
        />

        <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pb-20 pt-5 sm:px-6 lg:px-8">
          {/* Lime-hatched Sync / Import Strip (collapses once synced + picks ready) */}
          <div id="sync-hub" className="scroll-mt-20">
            <AccountImportHub
              key={
                hydrated
                  ? `hub-${connectedAccount?.provider ?? "none"}-${connectedAccount?.username ?? "none"}-${Boolean(recommendations)}`
                  : "hub-init"
              }
              connectedAccount={connectedAccount}
              savedProfiles={savedProfiles}
              oauthStatus={oauthStatus}
              isLoading={isSyncing || isGenerating}
              defaultCollapsed={Boolean(connectedAccount && recommendations)}
              onSyncAniList={handleSyncAniList}
              onSyncMal={handleSyncMal}
              onSwitchProfile={handleSwitchProfile}
              onForgetProfile={handleForgetProfile}
              onImportEntries={handleImportEntries}
              onLoadSample={handleLoadSample}
              onResync={handleResync}
              onDisconnectOAuth={handleDisconnectOAuth}
              onNotify={notify}
            />
          </div>

          {/* Standalone Snapshot Bar when synced BEFORE first curation */}
          {entries.length > 0 && !recommendations && (
            <TasteSnapshotBar
              profile={tasteProfile}
              settings={settings}
              isGenerating={isGenerating}
              onToggleHiddenGem={() =>
                setSettings((prev) => ({ ...prev, hiddenGemMode: !prev.hiddenGemMode }))
              }
              onOpenTasteDrawer={() => setTasteDrawerOpen(true)}
              onOpenCustomPtw={() => setCustomPtwOpen(true)}
              onGenerate={() => runCuration(entries, settings, true)}
            />
          )}

          {/* Compact Feature Row before a list is synced */}
          {entries.length === 0 && (
            <section aria-label="How Kura works" className="grid gap-4 md:grid-cols-3">
              {[
                {
                  icon: Clapperboard,
                  mascot: ANIME_MASCOTS[1],
                  title: "Staff & Studio Lineage",
                  desc: "Matches directors, writers, and studios from your 6+/10 rated anime.",
                },
                {
                  icon: Compass,
                  mascot: ANIME_MASCOTS[3],
                  title: "Clear Sequel Tags",
                  desc: "Flags every sequel with its prequel title so nothing catches you off guard.",
                },
                {
                  icon: Shield,
                  mascot: ANIME_MASCOTS[4],
                  title: "Honest Caveats",
                  desc: "Notes why each pick fits — plus one honest warning from your drops.",
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#0A0A0C] p-4"
                  >
                    <div
                      className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border"
                      style={{ borderColor: `${card.mascot.accentHex}55` }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={card.mascot.imageUrl}
                        alt=""
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
                        <Icon className="h-3.5 w-3.5 text-[#9AE61F]" aria-hidden="true" />
                        {card.title}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                        {card.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Two-column Recommendation Feed + Top Matches Sidebar */}
          <div ref={feedAnchorRef} className="scroll-mt-20">
            {recommendations && (
              <RecommendationFeed
                key={`${recommendations.customPtwOnly ? "ptw-only" : "normal"}-${recommendations.generatedAt}`}
                data={recommendations}
                profile={tasteProfile}
                settings={settings}
                vibePrompt={settings.vibePrompt ?? ""}
                selectedGenres={settings.selectedGenres ?? []}
                maxEpisodes={settings.maxEpisodes ?? null}
                isRegenerating={isGenerating}
                onChangeVibePrompt={(val) =>
                  setSettings((prev) => ({ ...prev, vibePrompt: val }))
                }
                onChangeSelectedGenres={(genres) =>
                  setSettings((prev) => ({ ...prev, selectedGenres: genres }))
                }
                onChangeMaxEpisodes={(val) =>
                  setSettings((prev) => ({ ...prev, maxEpisodes: val }))
                }
                onToggleHiddenGem={() =>
                  setSettings((prev) => ({ ...prev, hiddenGemMode: !prev.hiddenGemMode }))
                }
                onOpenTasteDrawer={() => setTasteDrawerOpen(true)}
                onOpenCustomPtw={() => setCustomPtwOpen(true)}
                onRefine={() => runCuration(entries, settings, false)}
                onClearRefine={handleClearRefine}
                onClearCustomPtw={handleClearCustomPtw}
                onInspect={(item) => setSelectedItem(item)}
                onNotify={notify}
              />
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-white/[0.07] bg-black md:pl-14">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-black italic text-white">
              KURA<span className="text-[#9AE61F]">.</span>
            </span>
            <span>Personalized anime curation powered by MyAnimeList & AniList.</span>
          </div>
          <p className="font-mono text-[11px]">
            Zero keys needed · Profiles stored locally in browser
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

      <CustomPtwModal
        open={customPtwOpen}
        onClose={() => setCustomPtwOpen(false)}
        watchHistoryCount={entries.length}
        isSubmitting={isGenerating}
        onSubmit={handleRankCustomPtw}
        onNotify={notify}
      />

      <AnimeDetailDialog
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
