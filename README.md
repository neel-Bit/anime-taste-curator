# Kura — Personalized Anime Curation & Discovery

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fneel-Bit%2Fanime-taste-curator&env=GEMINI_API_KEY&envDescription=Optional%20server-side%20Gemini%20API%20key%20(users%20can%20also%20bring%20their%20own%20key%20in%20the%20UI)&project-name=anime-taste-curator&repository-name=anime-taste-curator)

**Kura** is a calm, eye-comfort dark-themed web workspace for personalized anime curation and discovery. Instead of serving generic top-10 popularity lists, Kura extracts recurring **directors, series composers, original creators, studios, and community tags** from your 8+/10 favorites, weighs your **recently watched mood**, learns dealbreakers from your **dropped/low-rated titles**, and runs a two-stage hybrid recommendation pipeline across both your **Plan-to-Watch backlog** and **fresh discoveries** (strictly excluding everything already on your list).

---

## Features

- **Unified Account & Multi-Format Ingestion Hub**
  - **AniList Public Username Sync** — Zero API keys needed (`MediaListCollection` GraphQL query).
  - **MyAnimeList v2 Username Sync** — Paginated server-side proxy (`/api/sync/mal`) fetching up to 5,000 entries with AniList staff/tag enrichment. Supports `MAL_CLIENT_ID` env var or browser-stored BYOK Client ID.
  - **OAuth2 Account Sign-In** — Next.js routes for **MyAnimeList (PKCE `plain`)** (`/api/auth/mal`) and **AniList** (`/api/auth/anilist`) with CSRF protection, HttpOnly cookies, connected profile badge, and **Re-Sync Recent Activity**.
  - **Drag-and-Drop File Import** — MAL `.xml` & compressed `.xml.gz` (decompressed in-browser via `DecompressionStream`), auto-detected `.csv` / `.tsv`, and plain-text paste lists with inline annotations (`Title - 9/10 [slow burn, great directing]`).
  - **1-Click Demo** — *"Try with Sample MAL Profile"* loads a curated 20-title profile immediately.
- **Interactive Taste Profile Tuning**
  - Automatic bucketing into **Favorites (`>= 8`)**, **Recent Watches**, **Dropped / Low-Rated (`<= 5`)**, and **Plan-to-Watch Pool**.
  - Editable **3–5 word appeal notes** next to top favorites.
  - **Hidden Gem Mode** (filters out titles ranked inside the top 150 most popular on MAL / AniList).
  - **Staff & Studio Weighting** toggle + **Recent Mood Weighting** slider + custom hard exclusions (e.g., *"no dense isekai"*, *"avoid excessive fanservice"*).
- **Two-Stage Hybrid Curation Pipeline (`/api/recommend`)**
  - Deterministic affinity scoring across directors, writers, studios, genres, and community tags with strict deduplication across *all* statuses.
  - Structured JSON output via the official **`@google/genai`** SDK (`interactions.create`) defaulting to **`gemini-helium`** *(current replacement for deprecated `gemini-2.5-flash`)*, or any **OpenAI-compatible endpoint**, plus a graceful **Affinity Engine** fallback when no API key is configured.
  - **Bring Your Own API Key (BYOK)** modal saved exclusively in `localStorage`.
- **Fluid Eye-Comfort Dark UI**
  - Warm charcoal/slate palette (`#0E1015` / `#161922` / `#242936` / `#EAECEF` / `#949BA8` with indigo `#7C8CF8` and amber `#E5A95C` accents).
  - Framer Motion spring animations honoring `prefers-reduced-motion`.
  - Accessible native `<dialog>` modals and drawer with lazy-loaded YouTube trailers, **Refine Vibe** bar, and **Markdown / CSV / MAL-compatible XML** exports.

---

## Tech Stack

- **Next.js** (App Router, TypeScript)
- **Tailwind CSS v4** & **Framer Motion**
- **Google Gemini SDK** (`@google/genai` with `gemini-helium`) + OpenAI-compatible support
- **AniList GraphQL API**, **MyAnimeList Official API v2**, and **Jikan v4 REST API** (queued + cached)
- **Zod** validation & **Lucide** icons

---

## Local Development

```bash
npm install
cp .env.example .env.local   # optional — works out of the box without keys
npm run dev
```

Open `http://localhost:3000`.

### Production Check

```bash
npm run lint
npm run build
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Optional | Server-side Google Gemini API key ([Google AI Studio](https://aistudio.google.com/apikey)). Users can also supply their own key in the **API Keys** modal. |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-helium`. (Deprecated `gemini-2.5-*` names are automatically redirected to `gemini-helium`.) |
| `OPENAI_BASE_URL` | Optional | Server-side OpenAI-compatible API base URL (e.g. `https://api.openai.com/v1`). |
| `OPENAI_API_KEY` | Optional | API key for the OpenAI-compatible endpoint. |
| `OPENAI_MODEL` | Optional | Model name (defaults to `gpt-4o-mini`). |
| `MAL_CLIENT_ID` | Optional | Needed for public MAL v2 username sync & MAL OAuth2. Users can also enter their own Client ID in the **API Keys** modal. |
| `MAL_CLIENT_SECRET` | Optional | Optional secret for MAL OAuth2 confidential apps. |
| `MAL_REDIRECT_URI` | Optional | Defaults to `<origin>/api/auth/mal/callback`. |
| `ANILIST_CLIENT_ID` | Optional | Only needed for AniList OAuth2 private list sign-in (public AniList sync needs zero keys). |
| `ANILIST_CLIENT_SECRET` | Optional | Required if `ANILIST_CLIENT_ID` is set. |
| `ANILIST_REDIRECT_URI` | Optional | Defaults to `<origin>/api/auth/anilist/callback`. |

---

## Registering Free API Apps

### 1. MyAnimeList API v2 (PKCE OAuth2)
1. Go to [myanimelist.net/apiconfig](https://myanimelist.net/apiconfig) and click **Create ID**.
2. Set **App Type** to `web`.
3. Set **App Redirect URL** to:
   - Local: `http://localhost:3000/api/auth/mal/callback`
   - Production: `https://your-app.vercel.app/api/auth/mal/callback`
4. Copy the **Client ID** (and optional **Client Secret**) into `.env.local` or Vercel Environment Variables.

> Note: Kura uses MAL's required `plain` PKCE `code_challenge_method` automatically.

### 2. AniList OAuth2 (Optional)
Public AniList username sync works immediately with zero setup. To enable 1-click OAuth2 sign-in for private lists:
1. Go to [anilist.co/settings/developer](https://anilist.co/settings/developer) and click **Create New Client**.
2. Set **Redirect URL** to:
   - Local: `http://localhost:3000/api/auth/anilist/callback`
   - Production: `https://your-app.vercel.app/api/auth/anilist/callback`
3. Copy **Client ID** and **Client Secret** into `.env.local` or Vercel Environment Variables.

---

## License

MIT
