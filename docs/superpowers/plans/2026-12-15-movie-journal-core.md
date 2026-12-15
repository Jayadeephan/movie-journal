# Movie Journal — Core App (Movies + Diary, local) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable, offline-first web app where she logs movies (poster wall + ticket view) and writes diary entries, all stored on her device, with backup export/import.

**Architecture:** Static single-page PWA. IndexedDB (via Dexie) is the only data store; every record carries `updatedAt` and a soft-delete `deletedAt` so plan 2 (Google Drive sync) can merge devices without a schema change. Pure logic (dates, grouping, stats, backup) lives in small tested modules; React components only render and call repository functions.

**Tech Stack:** Vite, React 18, TypeScript (strict), React Router (`HashRouter`, for GitHub Pages), Dexie, vite-plugin-pwa, Vitest + @testing-library/react + fake-indexeddb + jsdom. Install latest stable versions at scaffold time; the lockfile pins them.

**Spec:** `docs/superpowers/specs/2026-12-15-movie-journal-design.md`

**Follow-on plans (not in this plan):** 2 — Google Drive sync; 3 — Vision board collage; 4 — polish + real-device testing on iPhone/iPad.

**Where the code lives:** a new repository for the app (recommended), with all paths below relative to its root. Decide before Task 1.

## Global Constraints

- Dates shown to her as `DD-MM-YYYY`; stored as ISO `YYYY-MM-DD` (watched/entry dates) and ISO 8601 timestamps (`createdAt`, `updatedAt`, `deletedAt`).
- "Today" = the device's local date, never `toISOString().slice(0,10)`.
- No sample data in her app; every section has a designed empty state.
- No streaks, reminders, mood trackers or mandatory prompts.
- Only the movie title she types is sent to TMDB; nothing else leaves the device in this plan.
- TMDB attribution shown in About (non-commercial use, attribution required).
- Look: deep maroon ground `#2a0d12`, paper `#fbf3e6`, coral `#ff8a6b` = theatre, teal `#5fc9b8` = streaming; display font Big Shoulders Display 700/800, body DM Sans 400/500/700 (Google Fonts, with system fallbacks). Light and dark themes via `prefers-color-scheme`. Reference mockups: https://claude.ai/artifact/GEeXrTqxvtCagnGbtSnhJW
- Touch targets ≥ 44px; inputs 16px font (prevents iOS zoom); works at 360px wide through desktop.
- Delete always offers Undo (soft delete), never a blocking confirm dialog alone.
- Rewatches allowed: the same title may be logged on different dates.
- Diary photos: max 4 per entry, compressed to longest edge 1600px, JPEG quality 0.82.
- TMDB key from `import.meta.env.VITE_TMDB_TOKEN` (v4 read access token, sent as `Authorization: Bearer`). Never commit it; `.env` is git-ignored, `.env.example` documents it.

## Review Focus

1. **Timezone edge:** logging at 00:15 IST must default to the new IST date, not yesterday's UTC date → test in Task 2 (`todayLocal` with TZ=Asia/Kolkata).
2. **No network / no TMDB key / TMDB error:** adding a movie must still save, with a title card instead of a poster → test in Task 5.
3. **Storage unavailable (private browsing, quota, blocked IndexedDB):** app shows a clear message instead of a blank screen → test in Task 3 and Task 1 shell.
4. **Bad backup file (not JSON, wrong version, truncated):** import rejects it with a message and changes nothing → test in Task 9.
5. **Long or non-Latin text (Tamil titles, emoji, 300-char notes):** layout never widens the screen; titles clamp/ellipsis → test in Task 6 (rendering) and Task 2 (grouping/stat keys unaffected).

---

### Task 1: Scaffold, app shell and theme

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.env.example`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/theme.css`, `src/components/TabBar.tsx`, `src/components/StorageBanner.tsx`, `src/test/setup.ts`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: routes `#/movies` (default), `#/movies/new`, `#/movies/:id`, `#/movies/:id/edit`, `#/diary`, `#/diary/new`, `#/diary/:id`, `#/vision` (placeholder "Coming soon" screen), `#/settings`. `TabBar` with Movies · Diary · Vision (bottom bar < 768px, side rail ≥ 768px). `StorageBanner({ reason: string })`.

- [ ] **Step 1:** Scaffold with `npm create vite@latest . -- --template react-ts`; add deps `react-router-dom dexie` and dev deps `vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom fake-indexeddb vite-plugin-pwa`. Scripts: `"test": "vitest run"`, `"dev"`, `"build"`, `"preview"`, `"typecheck": "tsc --noEmit"`. Vitest env `jsdom`, setup file imports `@testing-library/jest-dom` and `fake-indexeddb/auto`. `vite.config.ts` `base: './'`.
- [ ] **Step 2: Write the failing test**

```tsx
test('shows three tabs and opens Movies by default', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Movies' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Diary' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Vision' })).toBeInTheDocument();
});
test('settings is reachable', () => {
  window.location.hash = '#/settings';
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
});
```

- [ ] **Step 3:** Run `npm test` → FAIL (App has no tabs).
- [ ] **Step 4:** Implement `App` with `HashRouter`, the routes above (screens may be stubs with their heading), `TabBar` using `NavLink`, a settings icon link in the header, and `theme.css` with the Global Constraints colours/fonts as CSS variables for light + dark.
- [ ] **Step 5:** Run `npm test && npm run typecheck` → PASS.
- [ ] **Step 6:** Commit: `git commit -m "Scaffold app shell, routes and theme"`

### Task 2: Dates, grouping, stats and places (pure logic)

**Files:**
- Create: `src/lib/dates.ts`, `src/lib/group.ts`, `src/lib/stats.ts`, `src/lib/places.ts`, `src/types.ts`
- Test: `src/lib/dates.test.ts`, `src/lib/group.test.ts`, `src/lib/stats.test.ts`, `src/lib/places.test.ts`

**Interfaces:**
- Produces in `src/types.ts`:
```ts
export type Venue = 'theatre' | 'streaming';
export interface Movie {
  id: string; title: string; year?: number; tmdbId?: number; posterId?: string;
  watchedOn: string; venue: Venue; place: string; note?: string;
  createdAt: string; updatedAt: string; deletedAt?: string;
}
export interface DiaryEntry {
  id: string; date: string; title?: string; body: string; movieId?: string;
  photoIds: string[]; createdAt: string; updatedAt: string; deletedAt?: string;
}
```
- `todayLocal(now?: Date): string` · `formatDate(iso: string): string` (→ `DD-MM-YYYY`) · `weekday(iso: string): string` (English, e.g. `Saturday`) · `monthKey(iso: string): string` (`YYYY-MM`) · `monthLabel(key: string): string` (e.g. `December 2026`)
- `groupByMonth(movies: Movie[]): { key: string; label: string; items: Movie[] }[]`
- `yearStats(movies: Movie[], year: number): { films: number; inTheatres: number; topPlace: string | null }`
- `recentPlaces(movies: Movie[], venue: Venue, max = 6): string[]`

- [ ] **Step 1: Write the failing tests** (key assertions):

```ts
// dates — run this file with process.env.TZ = 'Asia/Kolkata' set in the test file before importing
expect(todayLocal(new Date('2026-12-15T18:45:00Z'))).toBe('2026-12-16'); // 00:15 IST
expect(formatDate('2026-12-12')).toBe('12-12-2026');
expect(weekday('2026-12-12')).toBe('Saturday');   // parse as local date, not UTC
expect(monthLabel('2026-12')).toBe('December 2026');

// group: deleted excluded; months newest first; within month watchedOn desc, then createdAt desc
// stats
expect(yearStats(sample, 2026)).toEqual({ films: 4, inTheatres: 2, topPlace: 'PVR' });
// topPlace compares case-insensitively ('pvr' and 'PVR' count together), returns the most recent spelling;
// tie → place used most recently; no movies → null; deleted movies never counted
// places: distinct case-insensitive, most recently used first, filtered by venue, at most `max`
expect(recentPlaces(sample, 'streaming')).toEqual(['Netflix', 'Prime Video']);
// a Tamil title and a 300-char note group and count like any other
```

- [ ] **Step 2:** Run `npm test src/lib` → FAIL (modules missing).
- [ ] **Step 3:** Implement. Parse `YYYY-MM-DD` with `new Date(y, m-1, d)` (local), never `new Date('YYYY-MM-DD')`.
- [ ] **Step 4:** Run `npm test src/lib` → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add date, grouping, stats and place helpers"`

### Task 3: Local database and repositories

**Files:**
- Create: `src/db/db.ts`, `src/db/movies.ts`, `src/db/diary.ts`, `src/db/blobs.ts`, `src/lib/id.ts`
- Modify: `src/App.tsx` (show `StorageBanner` when `openDb` fails)
- Test: `src/db/movies.test.ts`, `src/db/diary.test.ts`, `src/db/blobs.test.ts`, `src/db/db.test.ts`

**Interfaces:**
- Consumes: `Movie`, `DiaryEntry` from Task 2.
- Produces:
```ts
// db.ts — Dexie 'movie-journal', version 1, tables:
//   movies: 'id, watchedOn, updatedAt'   diary: 'id, date, movieId, updatedAt'   blobs: 'id'
export function openDb(): Promise<{ ok: true } | { ok: false; reason: string }>;
export function requestPersist(): Promise<boolean>; // navigator.storage.persist() if present, else false
// movies.ts
export type MovieInput = Omit<Movie, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;
export function addMovie(input: MovieInput): Promise<Movie>;
export function updateMovie(id: string, patch: Partial<MovieInput>): Promise<Movie>;
export function softDeleteMovie(id: string): Promise<void>;
export function restoreMovie(id: string): Promise<void>;
export function listMovies(): Promise<Movie[]>;          // excludes deleted
export function getMovie(id: string): Promise<Movie | undefined>;
export function useMovies(): Movie[] | undefined;        // dexie-react-hooks useLiveQuery; undefined while loading
// diary.ts — same shape: addEntry, updateEntry, softDeleteEntry, restoreEntry, listEntries (date desc), getEntry,
//            entriesForMovie(movieId): Promise<DiaryEntry[]>, useEntries()
// blobs.ts
export function putBlob(data: Blob): Promise<string>;
export function getBlob(id: string): Promise<Blob | undefined>;
export function useBlobUrl(id?: string): string | undefined; // object URL, revoked on unmount
// id.ts
export function newId(): string; // crypto.randomUUID()
```

- [ ] **Step 1: Write the failing tests:**

```ts
test('add then list movie', async () => {
  const m = await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  expect(m.id).toBeTruthy(); expect(m.createdAt).toBe(m.updatedAt);
  expect(await listMovies()).toHaveLength(1);
});
test('soft delete hides, restore brings back, updatedAt advances', async () => { /* … */ });
test('same title twice is allowed (rewatch)', async () => { /* two adds → length 2 */ });
test('entriesForMovie returns only non-deleted entries linked to that movie', async () => { /* … */ });
test('putBlob/getBlob round-trips bytes and type', async () => { /* … */ });
test('openDb reports failure instead of throwing', async () => {
  vi.spyOn(db, 'open').mockRejectedValueOnce(new Error('blocked'));
  expect(await openDb()).toEqual({ ok: false, reason: expect.any(String) });
});
```
Add `dexie-react-hooks` dependency. Reset the database between tests (`await db.delete(); await db.open()`).

- [ ] **Step 2:** Run `npm test src/db` → FAIL.
- [ ] **Step 3:** Implement. Every write sets `updatedAt = new Date().toISOString()`; soft delete sets `deletedAt` and `updatedAt`; restore removes `deletedAt` and sets `updatedAt`. In `App`, call `openDb()` then `requestPersist()` on start; on failure render `StorageBanner` with: "This browser isn't letting the journal save. If you're in private browsing, open it in a normal tab."
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add IndexedDB storage with soft delete"`

### Task 4: Movie search and poster caching (TMDB)

**Files:**
- Create: `src/lib/tmdb.ts`
- Test: `src/lib/tmdb.test.ts`

**Interfaces:**
- Produces:
```ts
export interface TmdbResult { tmdbId: number; title: string; year?: number; posterPath?: string }
export function hasTmdb(): boolean;                                  // token present
export function searchMovies(query: string, signal?: AbortSignal): Promise<TmdbResult[]>;
export function downloadPoster(posterPath: string): Promise<Blob>;   // w342 size
```
- Endpoints: `GET https://api.themoviedb.org/3/search/movie?query=<q>&include_adult=false` with `Authorization: Bearer <token>`; images `https://image.tmdb.org/t/p/w342<posterPath>`.

- [ ] **Step 1: Write the failing tests** (mock `fetch`):

```ts
test('maps results, takes year from release_date, max 8', async () => {
  mockFetch({ results: [{ id: 1, title: 'X', release_date: '2024-03-01', poster_path: '/a.jpg' }] });
  expect(await searchMovies('x')).toEqual([{ tmdbId: 1, title: 'X', year: 2024, posterPath: '/a.jpg' }]);
});
test('query under 2 chars returns [] without calling fetch', …);
test('only the query is sent: URL contains the encoded title and nothing else of hers', …);
test('non-OK response rejects with an Error', …);
test('no token → hasTmdb() false and searchMovies resolves []', …);
```

- [ ] **Step 2:** Run `npm test src/lib/tmdb` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add TMDB search and poster download"`

### Task 5: Add / edit a movie

**Files:**
- Create: `src/movies/MovieForm.tsx`, `src/movies/TitleSearch.tsx`, `src/movies/AddMovieScreen.tsx`, `src/movies/EditMovieScreen.tsx`
- Test: `src/movies/MovieForm.test.tsx`

**Interfaces:**
- Consumes: `addMovie`, `updateMovie`, `useMovies`, `putBlob` (Task 3); `searchMovies`, `downloadPoster` (Task 4); `recentPlaces`, `todayLocal` (Task 2).
- Produces: `MovieForm({ initial?: Movie, onSaved(m: Movie): void })`.

Behaviour: fields in this order — Title (search-as-you-type, 300ms debounce, abort stale requests, up to 8 results with poster thumb + year; picking one fills title/year/tmdbId), Date (`<input type="date">`, default `todayLocal()`), Where (Theatre | Streaming segmented toggle, default Theatre), Place (text, plus chips from `recentPlaces` for the chosen venue; tapping a chip fills it), Note (optional textarea). Save disabled until title and place are non-blank (trimmed). On save: if a TMDB result was picked, try `downloadPoster` → `putBlob` → `posterId`; any failure saves without a poster. After save navigate to the poster wall.

- [ ] **Step 1: Write the failing tests:**

```tsx
test('date defaults to today', …);                         // freeze time with vi.setSystemTime
test('cannot save without title and place', …);
test('place chips come from earlier entries of the same venue', …);
test('saves with a title card when search fails / offline', async () => {
  vi.mocked(searchMovies).mockRejectedValue(new Error('offline'));
  // type title, place → Save → addMovie called with posterId undefined; no error dialog shown
});
test('picking a result stores tmdbId, year and posterId', …);
test('poster download failure still saves the movie', …);
test('edit mode pre-fills fields and calls updateMovie', …);
```

- [ ] **Step 2:** Run `npm test src/movies/MovieForm` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add movie form with title search and place chips"`

### Task 6: Poster wall (Movies home)

**Files:**
- Create: `src/movies/PosterWall.tsx`, `src/movies/PosterCard.tsx`, `src/movies/TitleCard.tsx`, `src/movies/YearStats.tsx`
- Test: `src/movies/PosterWall.test.tsx`

**Interfaces:**
- Consumes: `useMovies`, `useBlobUrl` (Task 3); `groupByMonth`, `yearStats`, `formatDate` (Task 2).

Behaviour (matches mockup B): header "<year> on screen"; three stat tiles (films · in theatres · her usual spot, which is hidden when `topPlace` is null); year switcher (‹ year ›) showing only years that have entries, defaulting to the current year, or the latest year with entries; month sections newest first; 3-column grid on phone, more columns on wider screens (`repeat(auto-fill, minmax(110px, 1fr))`); each card is a 2:3 poster (or `TitleCard`: venue-coloured gradient with the title in display type) with a date chip and the place underneath; titles clamp to 3 lines; the card links to `#/movies/:id`. A floating + button links to `#/movies/new`. Empty state (no movies at all): an inviting message and a large "Add your first movie" button; no stats.

- [ ] **Step 1: Write the failing tests:**

```tsx
test('empty state invites the first movie and hides stats', …);
test('groups by month with correct stats', …);       // 3 movies across Nov/Dec → 2 headings, "3" films
test('switching year shows that year only', …);
test('movie without poster renders TitleCard with its title', …);
test('a 200-char Tamil title is clamped (has class "clamp-3") and the page does not overflow', …);
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add poster wall with year stats"`

### Task 7: Ticket view (movie detail)

**Files:**
- Create: `src/movies/TicketScreen.tsx`, `src/components/UndoToast.tsx`
- Test: `src/movies/TicketScreen.test.tsx`

**Interfaces:**
- Consumes: `getMovie`, `softDeleteMovie`, `restoreMovie`, `entriesForMovie` (Task 3).
- Produces: `UndoToast({ message: string, onUndo(): void, ms?: number })` (default 6000ms); reused by Task 8.

Behaviour (matches mockup A): a large ticket with the poster or title card, title, `formatDate(watchedOn)` + weekday, place, a coral/teal stub by venue, and the note if present. A "From her diary" list links to linked entries; "Write about this movie" links to `#/diary/new?movie=<id>`. Edit links to the edit screen. Delete soft-deletes, returns to the wall and shows `UndoToast("Movie removed")`. An unknown id shows "This movie isn't here anymore" with a link back.

- [ ] **Step 1: Write the failing tests:** renders fields and `12-12-2026 · Saturday`; delete then Undo restores; linked diary entries are listed; unknown id message.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add ticket view with delete and undo"`

### Task 8: Diary

**Files:**
- Create: `src/diary/DiaryList.tsx`, `src/diary/EntryEditor.tsx`, `src/diary/MoviePicker.tsx`, `src/diary/PhotoStrip.tsx`, `src/lib/image.ts`
- Test: `src/diary/EntryEditor.test.tsx`, `src/diary/DiaryList.test.tsx`, `src/lib/image.test.ts`

**Interfaces:**
- Consumes: diary repo functions, `putBlob`, `useBlobUrl`, `useMovies` (Task 3); `UndoToast` (Task 7); date helpers (Task 2).
- Produces: `fitWithin(w: number, h: number, max: number): { w: number; h: number }`; `compressImage(file: File, maxEdge = 1600, quality = 0.82): Promise<Blob>` (canvas → `image/jpeg`).

- [ ] **Step 0: Mock up first.** Before coding, add Diary list + editor artboards to the mockup canvas in the same visual language, and get the gift-giver's OK.
- [ ] **Step 1: Write the failing tests:**

```ts
expect(fitWithin(4000, 3000, 1600)).toEqual({ w: 1600, h: 1200 });
expect(fitWithin(800, 600, 1600)).toEqual({ w: 800, h: 600 });
```
```tsx
test('new entry defaults to today and autosaves 800ms after typing stops', …); // fake timers; addEntry once, then updateEntry
test('opening #/diary/new?movie=<id> pre-links that movie', …);
test('MoviePicker lists her logged movies, newest first, searchable by title', …);
test('5th photo is refused with "Up to 4 photos per entry"', …);
test('list shows date, weekday, title or first line, and poster thumb when linked', …);
test('empty diary shows the invitation, not a blank list', …);
test('delete then undo restores the entry', …);
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. The entry is created on the first non-empty keystroke (never an empty saved entry); later edits update it. Body is plain text rendered with `white-space: pre-wrap`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add diary with movie links and photos"`

### Task 9: Settings — backup, PIN lock, About

**Files:**
- Create: `src/settings/SettingsScreen.tsx`, `src/lib/backup.ts`, `src/lib/pin.ts`, `src/components/PinGate.tsx`
- Modify: `src/App.tsx` (wrap routes in `PinGate`)
- Test: `src/lib/backup.test.ts`, `src/lib/pin.test.ts`, `src/components/PinGate.test.tsx`

**Interfaces:**
- Produces:
```ts
// backup.ts — file format: { app: 'movie-journal', version: 1, exportedAt, movies: Movie[], diary: DiaryEntry[],
//   blobs: { id: string; type: string; base64: string }[] }   (includes soft-deleted rows, for sync later)
export function exportAll(): Promise<Blob>;                       // application/json
export function importAll(file: File): Promise<{ movies: number; entries: number }>;
// merge by id: incoming row wins only if its updatedAt is newer; blobs added if missing. All-or-nothing transaction.
// pin.ts — SHA-256(salt + pin) via crypto.subtle, stored in localStorage key 'mj-pin' as { salt, hash }
export function hasPin(): boolean;
export function setPin(pin: string): Promise<void>;            // 4–6 digits, else throws
export function verifyPin(pin: string): Promise<boolean>;
export function clearPin(): void;
```

Settings screen: "Back up to a file" (downloads `movie-journal-backup-YYYY-MM-DD.json`), "Restore from a file" (shows counts afterwards), PIN on/off/change, and an About section with this privacy text: "Your journal lives on your own devices (and, once sync is on, in a hidden folder in your own Google Drive). Nobody else has a copy. It isn't encrypted, and the PIN is a simple lock against someone casually scrolling your phone." plus the TMDB credit: "This product uses the TMDB API but is not endorsed or certified by TMDB." and the TMDB logo/link.

- [ ] **Step 1: Write the failing tests:**

```ts
test('export → wipe → import restores movies, entries and photo bytes', …);
test('import keeps the newer local row when the file row is older', …);
test('import of non-JSON rejects with "This isn\'t a journal backup file" and changes nothing', …);
test('import with version 2 or app !== "movie-journal" rejects and changes nothing', …);
test('setPin rejects "12" and "1234567"; verifyPin true only for the right PIN', …);
test('PinGate blocks content until the right PIN; wrong PIN shows "Try again"', …);
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. The import validates the whole file before opening a Dexie transaction over all three tables.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit: `git commit -m "Add backup export/import, PIN lock and About"`

### Task 10: Installable PWA and deployment

**Files:**
- Modify: `vite.config.ts` (vite-plugin-pwa), `index.html` (theme-color, apple-touch-icon, apple-mobile-web-app-capable meta)
- Create: `public/icons/` (placeholder icons 192, 512, maskable 512, apple-touch 180 — final art comes in plan 4), `.github/workflows/deploy.yml`, `README.md`

- [ ] **Step 1:** Configure vite-plugin-pwa: `registerType: 'autoUpdate'`; manifest name/short_name "Movie Journal" (placeholder until he names it), `display: 'standalone'`, `background_color` and `theme_color` `#2a0d12`, icons; precache the app shell; runtime-cache `image.tmdb.org` CacheFirst (fallback only; posters are stored in IndexedDB anyway).
- [ ] **Step 2:** Workflow: on push to `main`, `npm ci && npm test && npm run build`, deploy `dist/` to GitHub Pages with `actions/upload-pages-artifact` + `actions/deploy-pages`; `VITE_TMDB_TOKEN` from a repository secret.
- [ ] **Step 3:** Verify: `npm test && npm run typecheck && npm run build && npx vite preview` → build succeeds; in Chromium DevTools > Application the manifest is valid and the service worker is active; with the network set offline, reloading still shows the app and saved movies.
- [ ] **Step 4:** README: what the app is, how to run it, how to set `VITE_TMDB_TOKEN`, how she installs it (iPhone: Safari › Share › Add to Home Screen; Android: Install app).
- [ ] **Step 5:** Commit: `git commit -m "Make app installable and deploy to GitHub Pages"`
