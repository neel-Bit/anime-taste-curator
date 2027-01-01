# Kura — Personalized Anime Curation & Discovery

**Live App:** [https://anime-taste-curator.vercel.app/](https://anime-taste-curator.vercel.app/)

**Kura** is a calm, eye-comfort dark-themed web app for personalized anime curation and discovery. Instead of serving generic top-10 popularity lists, Kura extracts recurring **directors, series composers, original creators, studios, and community tags** from your `6+/10` rated anime, weighs your **recently watched mood**, learns dealbreakers from your **dropped/low-rated titles**, and ranks both your **Plan-to-Watch backlog** and **fresh discoveries** — strictly excluding everything already on your list as well as unaired or cancelled anime.

---

## Features

- **Account Connection & Multi-Format Import**
  - **MyAnimeList v2 Sync** — One-click **Connect MyAnimeList** OAuth2 sign-in (PKCE `plain`, includes private lists) or instant public username sync via `/api/sync/mal`. Paginates up to 5,000 entries and includes R+/`gray` entries so watched shows are never mistaken for new recommendations.
  - **AniList Sync** — Instant public username sync via AniList GraphQL (`MediaListCollection`) with zero API keys needed, plus optional OAuth2 sign-in (`/api/auth/anilist`).
  - **Remembered Profiles** — Saves your connected profile, watch history, preferences, and latest picks in `localStorage` across reloads, with a **Re-Sync Recent Activity** button anytime.
  - **Drag-and-Drop File & Text Import** — Supports MAL `.xml` / `.xml.gz` (in-browser `DecompressionStream`), auto-detected `.csv` / `.tsv`, and plain-text lists with optional inline annotations (`Title - 9/10 [slow burn, great directing]`).
  - **1-Click Sample Profile** — *"Try with Sample MAL Profile"* loads a curated demo list immediately.
- **Custom Plan-to-Watch Ranker**
  - Paste any Plan-to-Watch list in **any format** and rank it against your watched history to see what to watch next.
- **Interactive Taste Profile Tuning**
  - Automatic bucketing into **Liked (`6+/10` by default)**, **Recent Watches**, **Dropped / Low-Rated (`<= 5`)**, and **PTW Queue**.
  - Editable **3–5 word appeal notes** next to top favorites.
  - **Hidden Gem Mode** (filters out mainstream top-150 titles).
  - **Staff & Studio Weighting** toggle, **Recent Mood Weight** slider, minimum positive score setting, and custom hard exclusions (e.g., *"no dense isekai"*, *"avoid excessive fanservice"*).
- **Smart Curation & Filtering**
  - **Built-in Kura Affinity Engine** works out of the box with zero API keys required (with optional server-side LLM enrichment via `@google/genai` or an OpenAI-compatible endpoint if configured on the server).
  - **Multi-Select Genre Dropdown** (all 18 AniList genres) + **Refine Vibe** prompt bar (e.g., *"12 episode isekai anime with 5-8 rating on mal"*) + episode length filter + one-click **Clear**.
  - **Automatic Sequel Tags** — Checks AniList `PREQUEL` relations across both AniList ID and MAL ID, tagging every sequel with a **Sequel** badge, its prequel title, and your score if you already watched it.
  - **Aired-Only Results** — Automatically excludes not-yet-aired and cancelled anime.
  - **Four Feed Tabs** — **All Picks**, **From PTW**, **New Discoveries**, and **More Recommendations** (up to 18 extra ranked picks beyond the top 6 + 6).
- **Clean, Eye-Comfort Dark UI**
  - Simplified warm charcoal/slate palette (`#0E1015` / `#161922` / `#242936` / `#EAECEF` / `#949BA8` with indigo `#7C8CF8`, sakura `#E892B5`, and amber `#E5A95C` accents).
  - Compact interactive anime character mascot switcher featuring official AniList character portraits (saved in `localStorage`).
  - Smooth Framer Motion transitions honoring `prefers-reduced-motion`.
  - Native `<dialog>` detail modal with lazy-loaded YouTube trailers and a compact **Export** dropdown (**Markdown**, **CSV**, and **MAL-compatible XML**).

---

## Tech Stack

- **Next.js** (App Router, TypeScript)
- **Tailwind CSS v4** & **Framer Motion**
- **AniList GraphQL API**, **MyAnimeList Official API v2**, and **Jikan v4 REST API** (queued, cached, and timeout-guarded)
- **Google Gemini SDK** (`@google/genai`, optional server-side) & OpenAI-compatible support
- **Zod** validation & **Lucide** icons

---

## Local Development

```bash
npm install
cp .env.example .env.local   # optional — works out of the box without server LLM keys
npm run dev
```

Open `http://localhost:3000`.

### Production Check

```bash
npm run lint
npx tsc --noEmit
npm run build
```

---

## Environment Variables (Optional Server Config)

| Variable | Required | Description |
|---|---|---|
| `MAL_CLIENT_ID` | Optional | Enables public MyAnimeList v2 username sync & MAL OAuth2 (register at [myanimelist.net/apiconfig](https://myanimelist.net/apiconfig)). |
| `MAL_CLIENT_SECRET` | Optional | Required if your MAL `web` app expects a confidential client secret during OAuth2 token exchange. |
| `MAL_REDIRECT_URI` | Optional | Defaults to `<origin>/api/auth/mal/callback`. |
| `ANILIST_CLIENT_ID` | Optional | Only needed for AniList OAuth2 private list sign-in (public AniList sync needs zero keys). |
| `ANILIST_CLIENT_SECRET` | Optional | Required if `ANILIST_CLIENT_ID` is set. |
| `ANILIST_REDIRECT_URI` | Optional | Defaults to `<origin>/api/auth/anilist/callback`. |
| `GEMINI_API_KEY` | Optional | Server-side Google Gemini API key ([Google AI Studio](https://aistudio.google.com/apikey)) for optional LLM-written editorial summaries. |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-helium`. (Deprecated `gemini-2.5-*` names automatically fall back to `gemini-helium`.) |
| `OPENAI_BASE_URL` | Optional | Optional server-side OpenAI-compatible API base URL. |
| `OPENAI_API_KEY` | Optional | API key for the OpenAI-compatible endpoint. |
| `OPENAI_MODEL` | Optional | Model name (defaults to `gpt-4o-mini`). |

---

## Registering Free API Apps

### 1. MyAnimeList API v2 (PKCE OAuth2)
1. Go to [myanimelist.net/apiconfig](https://myanimelist.net/apiconfig) and click **Create ID**.
2. Set **App Type** to `web`.
3. Set **App Redirect URL** to:
   - Local: `http://localhost:3000/api/auth/mal/callback`
   - Production: `https://anime-taste-curator.vercel.app/api/auth/mal/callback`
4. Copy the **Client ID** (and optional **Client Secret**) into `.env.local` or Vercel Environment Variables.

> Kura automatically uses MAL's required `plain` PKCE `code_challenge_method`.

### 2. AniList OAuth2 (Optional)
Public AniList username sync works immediately with zero setup. To enable 1-click OAuth2 sign-in for private lists:
1. Go to [anilist.co/settings/developer](https://anilist.co/settings/developer) and click **Create New Client**.
2. Set **Redirect URL** to:
   - Local: `http://localhost:3000/api/auth/anilist/callback`
   - Production: `https://anime-taste-curator.vercel.app/api/auth/anilist/callback`
3. Copy **Client ID** and **Client Secret** into `.env.local` or Vercel Environment Variables.

---

## License

MIT
