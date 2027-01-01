export type ListStatus =
  | "COMPLETED"
  | "WATCHING"
  | "PLAN_TO_WATCH"
  | "DROPPED"
  | "ON_HOLD";

export interface StaffMember {
  id?: number;
  name: string;
  role: string; // e.g., Director, Series Composition, Original Creator
}

export interface AnimeMetadata {
  anilistId?: number;
  malId?: number;
  title: string;
  titleEnglish?: string;
  titleNative?: string;
  format?: string; // TV, MOVIE, OVA, ONA, SPECIAL
  seasonYear?: number;
  episodes?: number | null;
  status?: string;
  coverImage?: string;
  bannerImage?: string;
  averageScore?: number; // 0-100
  popularity?: number; // member count (higher = more popular)
  popularityRank?: number; // estimated or API rank (1 = most popular)
  genres: string[];
  tags: { name: string; rank?: number; isMediaSpoiler?: boolean }[];
  studios: string[];
  staff: StaffMember[];
  synopsis?: string;
  trailer?: {
    id: string;
    site: string;
    thumbnail?: string;
  } | null;
  siteUrl?: string;
  malUrl?: string;
}

export interface AnimeEntry {
  key: string; // deterministic key for React/editing
  malId?: number;
  anilistId?: number;
  title: string;
  status: ListStatus;
  score: number; // 0 = unrated, 1..10
  episodesWatched?: number;
  totalEpisodes?: number | null;
  finishDate?: string; // ISO or YYYY-MM-DD
  updatedAt?: number; // unix seconds
  tags?: string[];
  notes?: string; // raw notes from CSV/paste/XML
  appealNote?: string; // user-editable 3-5 word appeal note
  isFavorite?: boolean;
  isCustomPtw?: boolean; // imported via custom PTW ranker
  isExplicit?: boolean; // explicit MAL nsfw=black entry (excluded, never enriched)
  metadata?: AnimeMetadata;
}

export interface ConnectedAccount {
  provider: "anilist" | "mal";
  username: string;
  avatarUrl?: string;
  authMode: "oauth" | "public";
  syncedAt: number;
  totalEntries: number;
  syncVersion?: number;
}

export interface WeightedSignal {
  name: string;
  weight: number;
  count: number;
  sourceTitles: string[];
}

export interface TasteSettings {
  hiddenGemMode: boolean; // filters out top 150 most popular
  staffStudioWeighting: boolean; // prioritizes overlapping directors, series composers, studios
  recentMoodWeight: number; // 0 to 1, default 0.65
  minPositiveScore: number; // default 6 (includes 6+/10 anime in taste signals!)
  exclusions: string[]; // custom hard exclusions (e.g., "dense isekai", "excessive fanservice")
  maxEpisodes?: number | null;
  vibePrompt?: string;
  selectedGenres?: string[];
}

export interface TasteProfile {
  favorites: AnimeEntry[];
  recentWatches: AnimeEntry[];
  dislikes: AnimeEntry[];
  ptwPool: AnimeEntry[];
  watching: AnimeEntry[];
  onHold: AnimeEntry[];
  allEntries: AnimeEntry[];
  topStudios: WeightedSignal[];
  topDirectors: WeightedSignal[];
  topComposers: WeightedSignal[];
  topCreators: WeightedSignal[];
  topGenres: WeightedSignal[];
  topTags: WeightedSignal[];
  avoidTags: WeightedSignal[];
  avoidGenres: WeightedSignal[];
  excludedMalIds: number[];
  excludedAnilistIds: number[];
  excludedNormalizedTitles: string[];
  averageFavoriteScore: number;
}

export type RecommendationSource = "PTW" | "NEW_DISCOVERY" | "SEQUEL";

export interface RecommendationItem {
  id: string;
  source: RecommendationSource;
  anilistId?: number;
  malId?: number;
  title: string;
  titleEnglish?: string;
  coverImage?: string;
  bannerImage?: string;
  year?: number;
  episodes?: number | null;
  format?: string;
  studio: string;
  staffBadge?: string; // e.g., "Same Director as Monster"
  isSequel?: boolean; // true if this anime has a PREQUEL anime relation
  sequelOf?: string; // prequel title this continues
  sequelPrequelScore?: number; // user's score for the prequel if watched
  inPtw?: boolean; // true if sequel is already in user's PTW
  matchScore: number; // 0..99
  popularityRank?: number;
  averageScore?: number;
  genres: string[];
  tags: string[];
  whyItFits: string;
  potentialCaveat: string;
  staff: StaffMember[];
  synopsis?: string;
  trailer?: { id: string; site: string; thumbnail?: string } | null;
  siteUrl?: string;
  malUrl?: string;
  sharedSignals: string[];
  deterministicScore: number;
}

export interface RecommendationResponse {
  recommendations: RecommendationItem[];
  ptwPicks: RecommendationItem[];
  discoveries: RecommendationItem[];
  moreRecommendations?: RecommendationItem[];
  sequels?: RecommendationItem[];
  curationSummary: string;
  engine: "gemini" | "openai-compatible" | "algorithmic";
  modelUsed: string;
  generatedAt: number;
  notice?: string;
  activeFilters?: string[];
  customPtwOnly?: boolean;
  stats: {
    ptwCandidatesEvaluated: number;
    discoveryCandidatesEvaluated: number;
    sequelsTagged?: number;
    moreCount?: number;
    filteredOutAsSeen: number;
    filteredOutAsPopular: number;
  };
}

export interface ProviderConfig {
  provider: "gemini" | "openai";
  geminiApiKey?: string;
  geminiModel?: string;
  openaiBaseUrl?: string;
  openaiApiKey?: string;
  openaiModel?: string;
  malClientId?: string;
}

export interface CandidateAnime extends AnimeMetadata {
  source: RecommendationSource;
  deterministicScore: number;
  staffBadge?: string;
  sharedSignals: string[];
  userNotes?: string;
  matchedFavorites: string[];
}
