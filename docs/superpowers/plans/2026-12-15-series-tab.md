# Series Tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let Janani log series one season at a time, see what she's watching now, mark seasons finished in one tap, and look back at finished seasons on a poster wall.

**Architecture:** A new `series` Dexie table (schema version 2) with a data module mirroring `src/db/movies.ts`. Pure helpers in `src/lib/series.ts` shape the shelves and recap lines. Screens live in `src/series/` and reuse the movie components' look (poster card, ticket, title search, service chips). Diary entries gain an optional `seriesId`.

**Tech Stack:** Vite + React 19 + TypeScript (strict), React Router 7 (HashRouter), Dexie 4 + dexie-react-hooks, Vitest + Testing Library + fake-indexeddb.

**Spec:** `docs/superpowers/specs/2026-12-15-series-tab-design.md`

## Global Constraints

- Dates: ISO `YYYY-MM-DD` in data; `DD-MM-YYYY` (via `formatDate`) on screen.
- Every record keeps `createdAt`, `updatedAt`, optional `deletedAt` (soft delete with undo), for the later Drive sync.
- No episode counts, ratings, reminders or streaks.
- Saving never waits on the poster download (save first, poster in the background), same as movies.
- Copy is warm and plain; "Dropped" is shown without judgement.
- Run `npx tsc --noEmit && npm test` after every task; all tests stay green.
- Commits end with the session's Co-Authored-By and Claude-Session lines.

## Review Focus

1. **Finish date before start date** (she logs a season with a start date in the future, then taps Finished today): the finish date must never be before the start date. The one-tap Finished uses `max(today, startedOn)`; the form refuses with "The finish date can't be before the start date". Tests in Tasks 1 and 5.
2. **Season left blank or typed oddly** ("", "0", "abc", "120"): saved as no season, never `NaN`; only whole numbers 1–99 are kept. Test in Task 5.
3. **Status changed back from finished to watching** in the edit form: `finishedOn` is cleared so the season moves back to "Watching now". Test in Task 1.
4. **A diary entry linked to a movie, then to a series**: only one link is kept (linking one clears the other). Test in Task 8.
5. **Restoring an old (version 1) backup** with no `series` array: it restores, and series already on the device are kept. Test in Task 2.

---

### Task 1: Series data and storage

**Files:**
- Modify: `src/types.ts`, `src/db/db.ts`, `src/db/diary.ts`, `src/test/fixtures.ts`
- Create: `src/db/series.ts`
- Test: `src/db/series.test.ts`, `src/db/diary.test.ts`

**Interfaces:**
- Produces (types): `SeriesStatus = 'watching' | 'finished' | 'dropped'`; `Series { id; title; year?; tmdbId?; posterId?; season?: number; place: string; startedOn: string; finishedOn?: string; status: SeriesStatus; note?; createdAt; updatedAt; deletedAt? }`; `DiaryEntry.seriesId?: string`.
- Produces (db): `db.series` table; `db.version(2)` stores `series: 'id, status, startedOn, finishedOn, updatedAt'` and `diary: 'id, date, movieId, seriesId, updatedAt'`.
- Produces (`src/db/series.ts`): `type SeriesInput = Omit<Series, 'id'|'createdAt'|'updatedAt'|'deletedAt'>`; `addSeries(input): Promise<Series>`; `updateSeries(id, patch: Partial<SeriesInput>): Promise<Series>`; `finishSeries(id, today: string): Promise<Series>`; `dropSeries(id, today: string): Promise<Series>`; `softDeleteSeries(id)`; `restoreSeries(id)`; `listSeries(): Promise<Series[]>` (not deleted); `getSeries(id)`; `useSeries(): Series[] | undefined`.
- Produces (`src/db/diary.ts`): `entriesForSeries(seriesId): Promise<DiaryEntry[]>` (not deleted, newest first).
- Produces (fixtures): `series(p: Partial<Series> & { startedOn: string }): Series` defaulting `title: 'Show N'`, `place: 'Netflix'`, `status: 'watching'`.

- [ ] **Step 1: Write failing tests** in `src/db/series.test.ts`:
  - `add then list` — added series comes back from `listSeries()` with `status: 'watching'`.
  - `finishing sets status and finish date` — `finishSeries(id, '2026-12-15')` → `status 'finished'`, `finishedOn '2026-12-15'`, `updatedAt` advanced.
  - `finishing never dates before the start` — startedOn `'2026-12-20'`, `finishSeries(id, '2026-12-15')` → `finishedOn '2026-12-20'`.
  - `dropping records the day she stopped` — `dropSeries(id, '2026-12-15')` → `status 'dropped'`, `finishedOn '2026-12-15'`.
  - `back to watching clears the finish date` — finished series, `updateSeries(id, { status: 'watching' })` → `finishedOn` undefined.
  - `soft delete hides, restore brings back`.
  - In `src/db/diary.test.ts`: `entriesForSeries returns only non-deleted entries linked to that series`.
- [ ] **Step 2: Run** `npx vitest run src/db` — Expected: FAIL (module `./series` not found).
- [ ] **Step 3: Implement.** Add types, `db.version(2)` with the stores above (version 1 stays declared), `src/db/series.ts` mirroring `src/db/movies.ts`. `updateSeries` drops `finishedOn` whenever the resulting status is `'watching'`. `finishSeries`/`dropSeries` use `max(today, startedOn)` by string compare.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Store series seasons alongside movies".

### Task 2: Backups include series

**Files:**
- Modify: `src/lib/backup.ts`, `src/settings/SettingsScreen.tsx` (restore message, if it names counts)
- Test: `src/lib/backup.test.ts`

**Interfaces:**
- Consumes: `Series`, `db.series` (Task 1).
- Produces: backup `VERSION = 2`, file field `series: Series[]`; `importAll(file)` returns `{ movies, entries, series }`.

- [ ] **Step 1: Write failing tests:**
  - `export → wipe → import restores series too` — one series with `season: 3`, round-trips with all fields.
  - `a version 1 backup still restores and keeps series on the device` — hand-built v1 JSON (no `series` key) with one movie; after import the movie exists and a pre-existing series is untouched.
  - `a damaged series row is rejected` — series row missing `startedOn` → rejects with "This backup file is damaged." and nothing changes.
  - Existing "newer version" test now uses version `3`.
- [ ] **Step 2: Run** `npx vitest run src/lib/backup.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** Accept versions 1 and 2 (missing `series` → `[]`); `isSeries` checks `title`, `place`, `createdAt` strings, `startedOn` ISO day, `finishedOn` absent or ISO day, `status` one of the three, `season` absent or number. Merge rule as for movies (newer `updatedAt` wins) inside the same transaction.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Back up and restore series".

### Task 3: Series search and service choices

**Files:**
- Modify: `src/lib/tmdb.ts`, `src/movies/TitleSearch.tsx`, `src/lib/places.ts`
- Test: `src/lib/tmdb.test.ts`, `src/lib/places.test.ts`

**Interfaces:**
- Produces: `searchSeries(query, signal?): Promise<TmdbResult[]>` — GET `${API}/search/tv?query=…&include_adult=false`, maps `id → tmdbId`, `name → title`, `first_air_date` year → `year`, `poster_path → posterPath`; same 2-character minimum, 8 results, error on non-OK.
- Produces: `TitleSearch` prop `search?: (q: string, signal?: AbortSignal) => Promise<TmdbResult[]>` (default `searchMovies`) and `listLabel?: string` (default `'Matching movies'`).
- Produces: `serviceChoices(recent: string[]): string[]` — her `recent` first (her spelling), then `STREAMING_SERVICES` she hasn't used, case-insensitive dedupe. `streamingChoices(movies)` becomes `serviceChoices(recentPlaces(movies, 'streaming'))`.
- Produces: `recentSeriesPlaces(series: Series[], max = 6): string[]` — newest `startedOn` first, deduped, not deleted.

- [ ] **Step 1: Write failing tests:** `searchSeries maps name and first_air_date` (mock fetch returns `{ results: [{ id: 5, name: 'Panchayat', first_air_date: '2020-04-03', poster_path: '/p.jpg' }] }` → `[{ tmdbId: 5, title: 'Panchayat', year: 2020, posterPath: '/p.jpg' }]`, URL contains `/search/tv?query=Panchayat`); `serviceChoices puts her own spelling first` (`['netflix', 'Aha']` → starts `['netflix', 'Aha', 'Prime Video']`, no second Netflix or aha).
- [ ] **Step 2: Run** `npx vitest run src/lib` — Expected: FAIL.
- [ ] **Step 3: Implement** as above.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Search TV shows and share service choices".

### Task 4: Shelves, recap and memories

**Files:**
- Create: `src/lib/series.ts`
- Modify: `src/lib/memories.ts`
- Test: `src/lib/series.test.ts`, `src/lib/memories.test.ts`

**Interfaces:**
- Produces: `watchingNow(series: Series[]): Series[]` — status `'watching'`, not deleted, newest `startedOn` first.
- Produces: `finishedByMonth(series: Series[]): { key: string; items: Series[] }[]` — status finished or dropped, grouped by `finishedOn` month (`YYYY-MM`), months newest first, items newest `finishedOn` first.
- Produces: `seasonLabel(s: Series): string` — `'Season 3'`, or `''` when no season.
- Produces: `seriesRecapLine(items: Series[]): string` — `'1 season'` / `'N seasons'`, then `' · mostly X'` when one place has at least 2; dropped seasons are not counted.
- Produces: `Memory.kind` gains `'series'`; `onThisDay(movies, entries, today, series = [])` includes seasons whose `finishedOn` (status finished) is this day in an earlier year, title `"Panchayat · Season 3"` (or just the title).

- [ ] **Step 1: Write failing tests:** `watchingNow keeps only watching, newest first`; `finishedByMonth groups finished and dropped by finish month`; `seriesRecapLine counts seasons and names the usual service` (`3 finished on Netflix,Netflix,Prime` → `'3 seasons · mostly Netflix'`; one dropped extra not counted); `seasonLabel without a season is empty`; in memories: `a season finished on this day last year is a memory` (`kind 'series'`, `yearsAgo 1`, title `'Panchayat · Season 3'`).
- [ ] **Step 2: Run** `npx vitest run src/lib` — Expected: FAIL.
- [ ] **Step 3: Implement** in `src/lib/series.ts`; extend `onThisDay` with the optional `series` parameter (existing callers unchanged).
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Work out what she's watching and what she finished".

### Task 5: Add and edit a series

**Files:**
- Create: `src/series/SeriesForm.tsx`, `src/series/AddSeriesScreen.tsx`, `src/series/EditSeriesScreen.tsx`
- Test: `src/series/SeriesForm.test.tsx`

**Interfaces:**
- Consumes: `addSeries`, `updateSeries`, `useSeries` (Task 1); `searchSeries`, `TitleSearch` with `search`/`listLabel`, `serviceChoices`, `recentSeriesPlaces` (Task 3); `putBlob`, `downloadPoster`.
- Produces: `SeriesForm({ initial?: Series; onSaved(s: Series): void })`. Fields and labels: `Title` (TitleSearch, `listLabel 'Matching shows'`), `Season` (input `inputMode="numeric"`, optional), `Where` (chips from `serviceChoices(recentSeriesPlaces(series))` + `Other…`, plus a text input labelled `Service`), `Started` (date, default today), status segmented buttons `Watching` / `Finished` / `Dropped`, `Finished on` date (shown only for Finished or Dropped, default today), `Note (optional)`, `Save`.
- Produces: routes used by Task 8: AddSeriesScreen navigates to `/series/${id}` with `state: { fresh: true }`; EditSeriesScreen back to `/series/${id}`.

- [ ] **Step 1: Write failing tests** (TMDB mocked like `src/movies/MovieForm.test.tsx`):
  - `saves a watching season with service from a chip` — type "Panchayat", Season "3", tap chip "Prime Video", Save → stored `{ title 'Panchayat', season 3, place 'Prime Video', status 'watching', finishedOn undefined }`.
  - `season left blank or odd is saved as no season` — for each of `''`, `'0'`, `'abc'`, `'120'` → `season` undefined.
  - `finished needs a finish date on or after the start` — Started `2026-12-10`, Finished, Finished on `2026-12-01`, Save → alert "The finish date can't be before the start date", nothing saved.
  - `picking a search result fetches the poster after saving` — `onSaved` called before `downloadPoster` resolves; poster attached afterwards.
- [ ] **Step 2: Run** `npx vitest run src/series` — Expected: FAIL.
- [ ] **Step 3: Implement** following `MovieForm` (same error copy "Couldn't save. Please try again.", same retype-clears-poster rule). Season kept only if it is a whole number 1–99.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Add and edit series seasons".

### Task 6: Series tab

**Files:**
- Create: `src/series/SeriesWall.tsx`, `src/series/SeriesCard.tsx`
- Modify: `src/components/Illustrations.tsx` (add `EmptyTv`)
- Test: `src/series/SeriesWall.test.tsx`

**Interfaces:**
- Consumes: `useSeries`, `finishSeries` (Task 1); `watchingNow`, `finishedByMonth`, `seriesRecapLine`, `seasonLabel` (Task 4); `todayLocal`.
- Produces: `SeriesWall` (route `/series`): `h1 'Your series'`; region `Watching now` (horizontal row of `SeriesCard`, each with a button named `Finished <title>` showing text "Finished"); one section per month with `h2` month name and the recap line; dropped cards get class `dropped` and the text "Dropped"; empty state with `EmptyTv`, text "Every show you watch lands here, season by season." and link "Add a series you're watching" → `/series/new`; FAB link `Add a series` → `/series/new`.
- Produces: `SeriesCard({ series })` — link to `/series/${id}`, aria-label `"<title>, <season label>, <place>"`, poster or `TitleCard` with venue `'streaming'`.

- [ ] **Step 1: Write failing tests:** `empty state invites the first series`; `watching shelf and finished wall` (two watching, one finished Dec, one dropped Nov → `Watching now` has 2 links, headings `['December', 'November']`, Dropped text present, recap `'1 season'` for December); `tapping Finished moves it to the wall` (after click, the show is no longer in `Watching now` and a `December` heading appears; fake Date `2026-12-15`).
- [ ] **Step 2: Run** `npx vitest run src/series` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Show what she's watching and what she finished".

### Task 7: Series ticket

**Files:**
- Create: `src/series/SeriesTicket.tsx`
- Test: `src/series/SeriesTicket.test.tsx`

**Interfaces:**
- Consumes: `getSeries`, `finishSeries`, `dropSeries`, `softDeleteSeries`, `restoreSeries` (Task 1); `entriesForSeries`; `seasonLabel`; `useUndoToast`.
- Produces: route `/series/:id`. Shows `h1` title, season label, place, dates line — `"Watching since 02-06-2026"`, `"Started 02-06-2026 · Finished 20-06-2026"`, or `"Started … · Stopped …"` for dropped — note, "From your diary" list with "Write about this series" → `/diary/new?series=<id>`, Edit → `/series/<id>/edit`, Delete (undo toast "Series removed", back to `/series`). While watching: buttons `Finished` and `Dropped`. `state.fresh` shows "Added to your shelf" with the same print animation class as the movie ticket.

- [ ] **Step 1: Write failing tests:** `shows season, service and watching-since line`; `Finished button finishes it today` (fake Date) and the buttons disappear; `delete offers undo and goes back`; `a missing series says so` ("This series isn't here anymore.").
- [ ] **Step 2: Run** `npx vitest run src/series` — Expected: FAIL.
- [ ] **Step 3: Implement**, reusing the `.ticket` markup and classes from `src/movies/TicketScreen.tsx` with class `streaming`.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Give each season its own ticket".

### Task 8: Wire it in: tabs, Home, diary

**Files:**
- Modify: `src/App.tsx`, `src/components/TabBar.tsx`, `src/home/Home.tsx`, `src/diary/MoviePicker.tsx` (rename to `LinkPicker.tsx`), `src/diary/EntryEditor.tsx`, `src/diary/DiaryList.tsx`
- Test: `src/App.test.tsx`, `src/home/Home.test.tsx`, `src/diary/EntryEditor.test.tsx`, `src/diary/DiaryList.test.tsx`

**Interfaces:**
- Consumes: everything above.
- Produces: routes `/series`, `/series/new`, `/series/:id`, `/series/:id/edit`; tab order Home, Movies, Series, Diary, Vision (Series icon: a TV outline).
- Produces: Home region `Currently watching` (only when something is watching; links to each show) placed after Latest movie; `onThisDay` called with series.
- Produces: `LinkPicker({ onPick(link: { movieId?: string; seriesId?: string }): void; onClose })` — search box "Search your movies and series", movies and series in one newest-first list, each marked "Movie" or "Series".
- Produces: EntryEditor reads `?series=<id>`; linking a movie clears `seriesId` and vice versa; linked chip shows the series title and season label. DiaryList shows the linked series title (and poster thumb) the same way as a movie.

- [ ] **Step 1: Write failing tests:** App `shows five tabs` (Series link present, order as above); Home `currently watching lists shows in progress` and hidden when none; EntryEditor `linking a series replaces a movie link` (start with `?movie=`, pick a series → saved entry has `seriesId` and no `movieId`); EntryEditor `?series= pre-links the series`; DiaryList `shows the linked series`.
- [ ] **Step 2: Run** `npx vitest run` — Expected: those FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Add the Series tab and link shows from Home and the diary".

### Task 9: Look, check and ship

**Files:**
- Modify: `src/theme.css`

- [ ] **Step 1: Style** `Watching now` as a horizontal snap row of posters (about 40% width on phones) with the Finished button under each; `.dropped` posters at 45% opacity with a small paper "Dropped" tag; season label as a paper chip on the poster like the date chip; tab bar fits five tabs at 360 px wide (min tab width 56 px).
- [ ] **Step 2: Build and screenshot** with seeded data (`npm run build`, `npx vite preview`, Playwright at 390×844, dark and light): Series tab empty and full, add form, ticket, Home with Currently watching, diary link picker. Expected: no page errors; nothing clipped at 360 px.
- [ ] **Step 3: Run** `npx tsc --noEmit && npm test && npm run build` — Expected: all pass.
- [ ] **Step 4: Commit** "Style the Series tab", push `main`, wait for the deploy workflow to report success.
