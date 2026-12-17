# Home Page Ideas (Reminder, Year in Dots, Wrapped) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add today's vision-board reminder, a year-in-dots grid and a tap-through 2026 Wrapped to the Home page.

**Architecture:** Pure functions in `src/lib/home.ts` compute everything (word pick, lit days, Wrapped facts, which year to wrap). Three small components on Home read Dexie live queries and call them; `/wrapped/:year` is a new full-screen route.

**Tech Stack:** React 19, TypeScript strict, Dexie 4 + dexie-react-hooks, React Router 7 (HashRouter), Vitest + Testing Library + user-event, jsdom. TZ=Asia/Kolkata in tests.

**Spec:** `docs/superpowers/specs/2026-12-17-home-page-ideas-design.md`

## Global Constraints

- Dates shown to people as DD-MM-YYYY (`formatDate`); date logic on local dates (`todayLocal`, `parseLocal`).
- No new dependencies. Works offline.
- Respect `prefers-reduced-motion` for card transitions.
- Each new piece hides itself when it has nothing to show.
- Tests use made-up titles and words only; none of Janani's real data goes in the repo.
- Deleted rows (`deletedAt`) never count anywhere.
- Commits end with the session's Co-Authored-By and Claude-Session lines; push to `main` (user-authorized).

## Review Focus

1. A day with a movie and a diary entry → one coral dot, both listed when tapped (Task 1 test `yearDays merges kinds`).
2. Words with only spaces or line breaks → skipped; line breaks shown as spaces (Task 1 test `boardWords`).
3. 1 January → Wrapped banner offers the year just ended, not the new one (Task 1 test `wrappedYear`).
4. A year with movies but no series → the series card is skipped, not "0 shows" (Task 3 test).
5. Leap year 2028 → February has 29 dots (Task 1 test `monthsOf`).

---

### Task 1: The home calculations

**Files:**
- Create: `src/lib/home.ts`
- Test: `src/lib/home.test.ts`

**Interfaces:**
- Consumes: `Movie`, `Series`, `DiaryEntry`, `BoardItem` from `src/types.ts`; `periodStats` from `src/lib/stats.ts`; `byNewest`, `alive` from `src/lib/order.ts`.
- Produces:
  - `boardWords(items: BoardItem[]): string[]` — live `kind: 'words'` items, text with whitespace runs collapsed to one space and trimmed, blanks dropped, sorted by item id.
  - `pickWords(words: string[], seed: string): string | null` — `null` for none; else `words[hash(seed) % words.length]`, hash = any stable string hash (e.g. FNV-1a 32-bit).
  - `type DayKind = 'movie' | 'series' | 'diary'`
  - `interface DayItem { kind: DayKind; id: string; title: string }`
  - `interface DayStory { kind: DayKind; items: DayItem[] }` — `kind` is the highest of its items by movie > series > diary.
  - `yearDays(year: number, movies: Movie[], series: Series[], entries: DiaryEntry[]): Map<string, DayStory>` — keys `YYYY-MM-DD`; movies on `watchedOn`, series on `startedOn` and `finishedOn` (once if equal), diary on `date` (title = `title?.trim() || 'Diary entry'`). Items ordered movie, series, diary.
  - `monthsOf(year: number): { key: string; label: string; days: string[] }[]` — 12 entries, key `YYYY-MM`, label 3-letter English (`'Jan'`), days as `YYYY-MM-DD`.
  - `wrappedYear(today: string): number | null` — December → that year; January → previous year; otherwise `null`.
  - `interface WrappedFacts { year: number; films: number; inTheatres: number; streaming: number; busiest: { month: string; films: number } | null; topPlace: string | null; topCount: number; shows: number; first: Movie | null; latest: Movie | null }` — `busiest.month` is a `YYYY-MM` key; ties go to the earlier month; `shows` counts finished seasons with `finishedOn` in the year, distinct titles case-insensitively (same rule as `seriesRecapLine`).
  - `wrappedFacts(year: number, movies: Movie[], series: Series[]): WrappedFacts`

- [ ] **Step 1: Write the failing tests** in `src/lib/home.test.ts`, using `movie()` and `series()` from `src/test/fixtures.ts` and plain `BoardItem` objects:
  - `boardWords`: items `{text:'  dream\n big '}`, `{text:'   '}`, a deleted one, a picture → `['dream big']`.
  - `pickWords`: `[]` → `null`; same seed twice → same word; over 30 consecutive dates with 5 words, at least 3 different words appear.
  - `yearDays merges kinds`: movie and diary on `2026-03-04` → `{kind:'movie', items:[movie, diary]}`; series started `2026-02-01`, finished `2026-02-20` → both days `kind:'series'`; a deleted movie and a 2025 movie → absent.
  - `monthsOf`: 2026 → 12 months, `Feb` has 28 days, `Dec` days end `'2026-12-31'`; 2028 Feb has 29.
  - `wrappedYear`: `'2026-12-17'`→2026, `'2027-01-01'`→2026, `'2026-11-30'`→null, `'2027-02-01'`→null.
  - `wrappedFacts`: 3 movies (2 theatre at PVR in March, 1 streaming in May) + seasons "Show A" S1 and S2 finished in 2026, "Show B" dropped → `films 3, inTheatres 2, streaming 1, busiest {month:'2026-03', films:2}, topPlace 'PVR', topCount 2, shows 1`, `first` the earliest by `watchedOn`, `latest` the newest; an empty year → `films 0, busiest null, first null`.

- [ ] **Step 2: Run** `npx vitest run src/lib/home.test.ts` — Expected: FAIL, cannot find `./home`.

- [ ] **Step 3: Implement `src/lib/home.ts`** with the signatures above.

- [ ] **Step 4: Run** `npx vitest run src/lib/home.test.ts` — Expected: all PASS.

- [ ] **Step 5: Commit** `git add src/lib/home.ts src/lib/home.test.ts && git commit -m "Add the home page calculations"`

### Task 2: Reminder, Wrapped banner and year in dots on Home

**Files:**
- Create: `src/home/TodayReminder.tsx`, `src/home/YearDots.tsx`, `src/home/WrappedBanner.tsx`
- Modify: `src/home/Home.tsx`, `src/theme.css`
- Test: `src/home/Home.test.tsx`

**Interfaces:**
- Consumes: Task 1's `boardWords`, `pickWords`, `yearDays`, `monthsOf`, `wrappedYear`; `useBoardItems`, `boardId` (`src/db/boards.ts`); `useMovies`, `useSeries`, `useEntries`; `formatDate`, `todayLocal`.
- Produces: `TodayReminder({ year, today })`, `YearDots({ year, today })`, `WrappedBanner({ today })`, all default exports. `WrappedBanner` links to `/wrapped/<year>`.

Order on Home (spec): greeting → TodayReminder → WrappedBanner → quick buttons → Latest movie → YearDots → the rest unchanged.

Copy (exact): reminder section `aria-label="Today's reminder"`, kicker "Today's reminder", words in `--hand`, link text "See your board" to `/vision`. Banner text "Your <year>, wrapped" with sub "Tap to look back". Dots heading "<year> in dots" and line "<N> days with a story" ("1 day with a story" for one). Each lit dot is a `<button>` with `aria-label` "<D> <Month>: <titles joined by ', '>" (e.g. "4 March: Salt Road, Diary entry") and `aria-pressed` when open; the detail line under the grid is `role="status"`, starts with `formatDate(day)`, then each title as a link (`/movies/:id`, `/series/:id`, `/diary/:id`). Unlit days are `<span aria-hidden>`; future days get class `future`; today gets class `today`.

- [ ] **Step 1: Write the failing tests** in `src/home/Home.test.tsx` (system time already 15-12-2026 21:00 IST):
  - `shows today's reminder from the board`: `startBoard(2026)`, add a words item "Dream big" → region "Today's reminder" contains "Dream big" and a "See your board" link to `/vision`.
  - `hides the reminder with no words`: board with only a picture item → no region "Today's reminder".
  - `offers Wrapped in December`: one 2026 movie → link "Your 2026, wrapped" with href `/wrapped/2026`; with no 2026 movies → no such link.
  - `lights the days with a story`: movie "Salt Road" on 2026-03-04 plus diary "Diary entry" same day → heading "2026 in dots", text "1 day with a story"; button "4 March: Salt Road, Diary entry"; clicking it shows status "04-03-2026" with link "Salt Road" to `/movies/<id>`.
  - `hides the dots with no stories`: no 2026 movies, series or diary → no heading "2026 in dots".
  - Existing Home tests keep passing.

- [ ] **Step 2: Run** `npx vitest run src/home` — Expected: the 5 new tests FAIL.

- [ ] **Step 3: Implement** the three components, wire them into `Home.tsx` in the order above, and add styles to `theme.css`: reminder card (`.today-reminder`), banner (`.wrapped-banner`, coral-to-maroon gradient), dots (`.year-dots` grid of 12 rows; dots ~10px, movie `--coral`, series `--teal`, diary `--muted` at 50%, empty = 1px `--line` outline, `.future` opacity .35, `.today` 2px `--ink` ring). Dots fit a 360 px wide screen without scrolling.

- [ ] **Step 4: Run** `npx vitest run src/home` — Expected: PASS.

- [ ] **Step 5: Commit** `git add src/home src/theme.css && git commit -m "Show today's reminder, the Wrapped banner and the year in dots on Home"`

### Task 3: Wrapped story cards

**Files:**
- Create: `src/wrapped/WrappedScreen.tsx`
- Modify: `src/App.tsx` (route `/wrapped/:year`; hide the tab bar on it the way other full-screen routes do, or render above it), `src/theme.css`
- Test: `src/wrapped/WrappedScreen.test.tsx`

**Interfaces:**
- Consumes: Task 1's `wrappedFacts`, `boardWords`, `pickWords`; `getName`; `useBlobUrl`; `TitleCard`; `monthLabel`-style month name via `toLocaleDateString('en-GB', {month:'long'})`.
- Produces: default export `WrappedScreen`.

Cards in order, each skipped when its condition fails (spec):
1. Intro — "<Name>'s <year>, wrapped" or "Your <year>, wrapped". Always.
2. Films — big "<films>" + "films" (or "film"), sub "<inTheatres> in theatres · <streaming> streaming". When films ≥ 1.
3. Busiest month — "<Month>" + "<n> films that month". When busiest.
4. Favourite place — "<topPlace>" + "<topCount> films there". When topCount ≥ 2.
5. Series — "<shows> shows" ("1 show") finished. When shows ≥ 1.
6. First and latest — two posters (TitleCard without a poster), labels "First" / "Latest" with titles. When films ≥ 2.
7. Closing — `pickWords(boardWords(items), String(year))` in `--hand` if any, then "Here's to <year+1>." Always.

Behaviour: progress bars (`aria-hidden`), current card in a `role="group"` with `aria-label` "Card <i> of <n>"; buttons "Previous" (left third) and "Next" (right two-thirds), keyboard ArrowLeft/ArrowRight; "Close" button → navigate to `/`; Next on the last card closes. Invalid or non-numeric `:year` → navigate to `/`. Transitions are a short fade, off under `prefers-reduced-motion`.

- [ ] **Step 1: Write the failing tests** (render in `MemoryRouter initialEntries={['/wrapped/2026']}` with `Routes` for `/wrapped/:year` and `/`):
  - `walks through the cards`: `setName('Asha')`, 3 movies (2 at PVR in March theatre, 1 streaming in May), one finished show → first group "Card 1 of 7" shows "Asha's 2026, wrapped"; Next → "3" and "2 in theatres · 1 streaming"; Next → "March"; Next → "PVR"; Next → "1 show"; Next → "First" and "Latest"; Next → "Here's to 2027."; Next → Home route rendered.
  - `skips cards with nothing to say`: 1 movie, no series → groups total 3 ("Card 1 of 3"): intro, films, closing.
  - `goes back and closes`: Previous on card 2 returns to card 1; ArrowRight advances; Close returns Home.
  - `uses a board word to close`: board 2026 with words "Dream big" → last card shows "Dream big".

- [ ] **Step 2: Run** `npx vitest run src/wrapped` — Expected: FAIL, module not found.

- [ ] **Step 3: Implement** `WrappedScreen`, the route and the styles (`.wrapped`: full viewport, dark `--maroon` background with a soft coral glow, numbers in `--display` at ~ 6rem).

- [ ] **Step 4: Run** `npx vitest run src/wrapped` — Expected: PASS.

- [ ] **Step 5: Commit** `git add src/wrapped src/App.tsx src/theme.css && git commit -m "Add 2026 Wrapped story cards"`

## Finish

- [ ] `npx vitest run` — Expected: all pass. `npx tsc -b && npm run build` — Expected: no errors.
- [ ] Real-browser check with Playwright on a preview build (`npx vite preview --port 4173 --strictPort`), phone (390×844) and laptop (1280×800), with made-up data: reminder shows, dots fit without horizontal scroll, tapping a dot shows its line, the banner opens Wrapped, every card fits the screen, Close returns Home, no page errors.
- [ ] Push to `main`, wait for the Deploy workflow to succeed.
