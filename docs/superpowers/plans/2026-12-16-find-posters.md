# Find Posters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A screen that walks through every movie and series season without a poster and lets her pick the right TMDB poster for each, or skip.

**Architecture:** A pure queue helper and a save helper in `src/lib/posters.ts`; one screen `src/posters/FindPosters.tsx` at `/posters` that reads the live queue, searches TMDB for the current item, and saves her pick. Entry points in Settings and on the two walls.

**Tech Stack:** React 19 + TypeScript, React Router 7, Dexie 4 + dexie-react-hooks, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-find-posters-design.md`

## Global Constraints

- Never save a poster she didn't tap. Never change the title she wrote; save only `posterId`, `tmdbId`, `year`.
- Exact copy from the spec: "Couldn't get that poster. Try another, or skip.", "No posters found for this name.", "Couldn't search right now. Check the internet and try again.", "Poster search isn't available in this copy of the app.", "Every movie and series has a poster.", buttons "Skip", "Search a different name", "Done for now", "Find posters".
- Up to 6 matches, only ones that have a poster.
- `npx tsc --noEmit && npm test` green after each task; commits end with the session trailers.

## Review Focus

1. **She taps a second match while the first is still downloading**: only one save happens; buttons are disabled while saving. Test in Task 2.
2. **The item she's on gets a poster or is deleted elsewhere** (another tab, Undo): the screen moves on to the next item without error, because it always shows the first unskipped item of the live queue. Test in Task 2 (save → next item appears).
3. **Same title twice** (a rewatch, or Dhurandhar on streaming and in a theatre): each entry is its own queue item; picking for one doesn't touch the other. Test in Task 1.
4. **A movie and a series with the same id-free title** use the right search: movies → `searchMovies`, series → `searchSeries`. Test in Task 2.
5. **Search results that have no poster** are not shown as choices. Test in Task 2.

---

### Task 1: Poster queue and saving

**Files:**
- Create: `src/lib/posters.ts`
- Test: `src/lib/posters.test.ts`

**Interfaces:**
- Produces: `interface PosterItem { kind: 'movie' | 'series'; id: string; title: string; date: string; place: string; label: string }` where `label` is the title plus `" · Season N"` for a season.
- Produces: `posterQueue(movies: Movie[], series: Series[]): PosterItem[]` — not deleted, no `posterId`; `date` = `watchedOn`, or `finishedOn ?? startedOn`; sorted newest date first, ties by title.
- Produces: `savePoster(item: PosterItem, pick: TmdbResult): Promise<void>` — `downloadPoster(pick.posterPath!)` → `putBlob` → `updateMovie`/`updateSeries` with `{ posterId, tmdbId: pick.tmdbId, year: pick.year }`. Throws if the download fails (nothing saved).

- [ ] **Step 1: Write failing tests** in `src/lib/posters.test.ts`:
  - `queue lists entries without posters, newest first` — fixtures: movie 14-12 no poster, movie 12-12 with `posterId`, deleted movie, series finished 13-12, series watching started 15-12 → ids in order `[watchingSeries, movie14, seriesFinished13]`; the season's `label` is `"Show · Season 2"` when `season: 2`.
  - `the same title twice is two items` — two "Dhurandhar" movies (streaming 31-01, theatre 25-03) → 2 items.
  - `savePoster stores poster, tmdb id and year, not the title` (db, `downloadPoster` mocked) → movie keeps its title, gets `posterId`, `tmdbId: 7`, `year: 2024`; works for a series too.
  - `a failed download saves nothing` → rejects; movie still has no `posterId`.
- [ ] **Step 2: Run** `npx vitest run src/lib/posters.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** in `src/lib/posters.ts`.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Work out which entries need posters, and save a chosen one".

### Task 2: Find posters screen

**Files:**
- Create: `src/posters/FindPosters.tsx`
- Modify: `src/App.tsx` (route `/posters`)
- Test: `src/posters/FindPosters.test.tsx`

**Interfaces:**
- Consumes: `posterQueue`, `savePoster`, `PosterItem` (Task 1); `searchMovies`, `searchSeries`, `hasTmdb` from `src/lib/tmdb.ts`; `formatDate`.
- Produces: route `/posters`, `h1` "Find posters", status line `"<n> left"`, region named by the item label showing `label`, date (DD-MM-YYYY) and place; match buttons named `"<title> (<year>)"` (or `"<title>"`) with a poster `img`.

- [ ] **Step 1: Write failing tests** (TMDB module mocked):
  - `shows the newest entry and its matches with posters only` — 2 results, one without `posterPath` → one match button; heading/label and `"2 left"` shown.
  - `picking a match saves it and moves to the next` → `downloadPoster` called once; first movie has `posterId`; next item's label shows; `"1 left"`.
  - `a second tap while saving does nothing` — `downloadPoster` pending; click match twice → called once.
  - `skip moves on without saving`.
  - `search a different name` — click "Search a different name", type "Kaadhal", submit → search called with "Kaadhal".
  - `series use the TV search` — a series item → `searchSeries` called, `searchMovies` not.
  - `no matches` → "No posters found for this name."; `search fails` → "Couldn't search right now. Check the internet and try again."; `download fails` → alert "Couldn't get that poster. Try another, or skip." and same item stays.
  - `all done` → "Every movie and series has a poster."
- [ ] **Step 2: Run** `npx vitest run src/posters` — Expected: FAIL.
- [ ] **Step 3: Implement.** Current item = first queue item whose `kind:id` isn't in a skipped `Set` held in state. Search runs when the current item or the search text changes (AbortController); default search text is the item's title. Thumbnails `https://image.tmdb.org/t/p/w185<posterPath>`. When `hasTmdb()` is false show "Poster search isn't available in this copy of the app." "Done for now" links to `/`.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Let her pick posters for entries that have none".

### Task 3: Entry points, look, ship

**Files:**
- Modify: `src/settings/SettingsScreen.tsx`, `src/movies/PosterWall.tsx`, `src/series/SeriesWall.tsx`, `src/theme.css`
- Test: `src/settings/SettingsScreen.test.tsx`, `src/movies/PosterWall.test.tsx`

**Interfaces:**
- Consumes: `posterQueue` (Task 1), `useMovies`, `useSeries`.
- Produces: Settings card `h2` "Posters" with text `"<n> without posters"` and link "Find posters" → `/posters` (card text "Every entry has a poster." and no link when 0). Walls: link `"Find posters for <n>"` → `/posters`, only when n > 0 (Movies wall counts movies, Series wall counts seasons).

- [ ] **Step 1: Write failing tests:** Settings `shows how many lack posters and links to the finder`; PosterWall `offers to find posters when some are missing` (and absent when every movie has `posterId`).
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**, plus styles: match grid 3 across on phones with 2:3 thumbnails, the current entry as a paper card, the wall link as a small pill under the heading.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test && npm run build`, then screenshot `/posters` with seeded data via `vite preview` + Playwright (TMDB is unreachable from the build machine, so the check covers the offline message and layout). Expected: no page errors.
- [ ] **Step 5: Commit** "Point her to Find posters from Settings and the walls", push `main`, wait for deploy success.
