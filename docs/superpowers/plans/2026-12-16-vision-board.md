# Vision Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the "coming soon" Vision tab with one vision board per year: an open two-page book she fills with pictures and word stickers, arranged by hand.

**Architecture:** Two new Dexie tables (`boards`, `boardItems`) and backup v3. Pure geometry in `src/lib/board.ts`. Each page is a fixed 600 × 800 logical canvas scaled to the screen with one CSS transform; items are absolutely placed by centre, scale and rotation. Gestures are hand-rolled Pointer Events that keep a draft pose during a gesture and save once when it ends.

**Tech Stack:** React 19 + TypeScript, React Router 7, Dexie 4 + dexie-react-hooks, Vitest + Testing Library + fake-indexeddb, Playwright for the final check.

**Spec:** `docs/superpowers/specs/2026-12-16-vision-board-design.md`

## Global Constraints

- Page canvas `PAGE_W = 600`, `PAGE_H = 800`; picture natural width `PICTURE_W = 240`; words max natural width `WORDS_MAX_W = 280`; `scale` clamped to 0.2–4; rotation snaps to 0 within ±2.5° (only in gestures that rotate).
- Board id is always `board-<year>`.
- Word styles: `strip`, `hand`, `bold`, `ink`, `pink`, `card`; card tones `sage`, `dusk`, `charcoal`, `blush`. Style chip names: "Paper strip", "Handwriting", "Bold", "Black strip", "Pink", "Card"; tone names "Sage", "Dusk", "Charcoal", "Blush".
- Exact copy: `"<year> vision board"` (h1), `"Start your <year> board"`, `"Pictures and words for the year you want."`, `"Couldn't add that photo. Try another."`, `"Removed from your board"`, buttons "Edit", "Done", "Add picture", "Add words" (shown as "+ Picture", "+ Words"), "Bring to front", "Send to back", "Move to page 1" / "Move to page 2", "Edit words", "Delete", "Resize or rotate", "Add", "Save", "Cancel"; textarea label "Your words"; "Page 1 of 2" / "Page 2 of 2".
- Words are 1–200 characters. Pictures compress to long edge 1200.
- Nothing from her real board (words or images) goes in the repository; her 2026 words travel only in a private restore file (Task 6).
- Backup format version 3; versions 1 and 2 still restore. Newer `updatedAt` wins.
- Viewing never moves anything; every change is saved when the gesture or action ends.
- `npx tsc --noEmit && npm test` green after each task; commits end with the session trailers; push to `main`.

## Review Focus

1. **Her 2026 restore file lands on a device where she already started a 2026 board**: one board, all items, no duplicate. Test in Task 1.
2. **1 January**: the tab opens on an empty 2027 with "Start your 2027 board", and 2026 is one tap back. Test in Task 3.
3. **An item dragged or nudged past the page edge**: its centre stays on the page. Tests in Tasks 2 and 4.
4. **A picture whose blob isn't on this device yet** (sync lag, partial restore): a blank paper frame, no crash. Test in Task 3.
5. **Very long words (200 characters)**: the sheet stops at 200 and the sticker wraps within its width instead of running off the page. Test in Task 4.

---

### Task 1: Board data and backup v3

**Files:**
- Modify: `src/types.ts`, `src/db/db.ts`, `src/lib/backup.ts`, `src/settings/SettingsScreen.tsx`
- Create: `src/db/boards.ts`
- Test: `src/db/boards.test.ts`, `src/lib/backup.test.ts`, `src/settings/SettingsScreen.test.tsx`

**Interfaces:**
- Produces (types):
  ```ts
  export type WordStyle = 'strip' | 'hand' | 'bold' | 'ink' | 'pink' | 'card';
  export type CardTone = 'sage' | 'dusk' | 'charcoal' | 'blush';
  export interface Board { id: string; year: number; createdAt: string; updatedAt: string; deletedAt?: string }
  export interface BoardItem {
    id: string; boardId: string; page: 0 | 1; kind: 'picture' | 'words';
    x: number; y: number; scale: number; rotate: number; z: number;
    blobId?: string; aspect?: number; text?: string; style?: WordStyle; tone?: CardTone;
    createdAt: string; updatedAt: string; deletedAt?: string;
  }
  ```
- Produces (`src/db/boards.ts`): `boardId(year: number): string`; `startBoard(year: number): Promise<Board>` (returns the live board, creates it, or un-deletes it); `useBoards(): Board[] | undefined` (live, year descending); `listItems(boardId: string): Promise<BoardItem[]>` and `useBoardItems(boardId: string): BoardItem[] | undefined` (live, z ascending); `type BoardItemInput = Omit<BoardItem, 'id'|'createdAt'|'updatedAt'|'deletedAt'>`; `addItem(input: BoardItemInput): Promise<BoardItem>`; `updateItem(id: string, patch: Partial<BoardItemInput>): Promise<BoardItem>`; `softDeleteItem(id: string): Promise<void>`; `restoreItem(id: string): Promise<void>`; `bringToFront(id: string): Promise<void>`; `sendToBack(id: string): Promise<void>` (z = max + 1 / min − 1 among live items on the same board and page).
- Produces (backup): `importAll` returns `{ movies, entries, series, boardItems }`.

- [ ] **Step 1: Write failing tests**
  - `boards.test.ts`:
    - `startBoard makes board-<year> once` — `startBoard(2026)` twice → one row, id `'board-2026'`, year 2026.
    - `items come back in layer order and deleted ones are hidden` — three items z 2, 0, 1 → `listItems` order z 0,1,2; soft-deleted item absent; `restoreItem` brings it back.
    - `bring to front and send to back only look at the same page` — page-0 items z 0,1 and a page-1 item z 9 → `bringToFront(a)` gives a z 2; `sendToBack(b)` gives b z −1.
  - `backup.test.ts`:
    - `version 3 round-trips boards and items` — export then import into an emptied db → same board and item (deep equal), result `boardItems: 1`.
    - `version 2 files without boards still restore` — existing v2 fixture → no throw, `boardItems: 0`.
    - `a 2026 file merges into a 2026 board started on this device` (Review Focus 1) — `startBoard(2026)` then import a v3 file containing board `board-2026` (newer updatedAt) and 2 items → `db.boards.count()` is 1 and 2 live items.
    - `a damaged item is refused` — item with `page: 3` → throws "This backup file is damaged."
  - `SettingsScreen.test.tsx`: `restore mentions vision board pieces when any came in` → message `"Restored 0 movies, 0 seasons, 0 diary entries and 2 vision board pieces."`; existing message unchanged when 0 pieces.
- [ ] **Step 2: Run** `npx vitest run src/db/boards.test.ts src/lib/backup.test.ts src/settings` — Expected: FAIL.
- [ ] **Step 3: Implement.** Dexie `version(3)` repeats the v2 stores and adds `boards: 'id, year, updatedAt'`, `boardItems: 'id, boardId, updatedAt'`. Backup `VERSION = 3`; accept 1, 2, 3; missing `boards`/`boardItems` → `[]`; validators check types (`page` 0|1, `kind`, finite numbers, `style`/`tone` from the lists, `blobId` string for pictures, `text` string for words); merge both tables in the same transaction. Settings message: when `boardItems > 0`, `Restored <m> movies, <s> seasons, <e> diary entries and <n> vision board piece(s).` (singular "1 vision board piece").
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Store vision boards and include them in backups".

### Task 2: Board geometry

**Files:**
- Create: `src/lib/board.ts`
- Test: `src/lib/board.test.ts`

**Interfaces:**
- Produces: constants `PAGE_W`, `PAGE_H`, `PICTURE_W`, `WORDS_MAX_W`, `MIN_SCALE`, `MAX_SCALE`; `interface Pose { x: number; y: number; scale: number; rotate: number }`; `interface Pt { x: number; y: number }`;
  `clampPose(p: Pose): Pose` (x 0–600, y 0–800, scale 0.2–4, rotate normalised to (−180, 180]);
  `moveBy(p: Pose, dx: number, dy: number): Pose`;
  `pinch(p: Pose, a0: Pt, b0: Pt, a1: Pt, b1: Pt): Pose` (scale × distance ratio, rotate + angle change, centre + midpoint change, snapped, clamped);
  `handleDrag(p: Pose, from: Pt, to: Pt): Pose` (vectors from the item centre: scale × length ratio, rotate + angle change, snapped, clamped);
  `snapRotate(deg: number): number` (0 within ±2.5);
  `newPose(count: number, rand: () => number): Pose` (centre of page offset by `((count % 5) - 2) * 24` on both axes, scale 1, rotate `round((rand() * 8 - 4) * 2) / 2`);
  `frontZ(zs: number[]): number` (max + 1, 0 when empty); `backZ(zs: number[]): number` (min − 1, 0 when empty).

- [ ] **Step 1: Write failing tests**
  - `moveBy keeps the centre on the page` (Review Focus 3) — `moveBy({x:590,y:10,scale:1,rotate:0}, 50, -50)` → `{x:600, y:0}`.
  - `pinch doubles and turns` — a0 (100,100), b0 (200,100) → a1 (100,100), b1 (100,300): scale ×2, rotate +90, centre moved by the midpoint change.
  - `handleDrag scales and rotates around the centre` — centre (300,400), from (400,400) to (300,600): scale ×2, rotate +90.
  - `small tilts snap straight` — `snapRotate(2)` → 0, `snapRotate(-2.4)` → 0, `snapRotate(3)` → 3.
  - `scale stays between 0.2 and 4` — pinch to ×100 → 4; to ×0.001 → 0.2.
  - `new items fan out from the middle with a small tilt` — `newPose(0, () => 0.5)` → `{x:252,y:352,scale:1,rotate:0}`; rotate stays within ±4.
  - `front and back layers` — `frontZ([0,3,1])` 4, `backZ([0,3,1])` −1, both 0 for `[]`.
- [ ] **Step 2: Run** `npx vitest run src/lib/board.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the functions above (angles via `Math.atan2`, degrees).
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Add the maths for moving, resizing and turning board pieces".

### Task 3: Viewing boards

**Files:**
- Create: `src/vision/VisionScreen.tsx`, `src/vision/BoardSpread.tsx`, `src/vision/BoardPage.tsx`, `src/vision/BoardItemView.tsx`, `src/vision/usePageScale.ts`
- Modify: `src/App.tsx` (route `/vision` → `VisionScreen`; remove `VisionSoon`), `src/theme.css`, `index.html` (add `DM+Serif+Display:ital@0;1` to the existing Google Fonts link)
- Test: `src/vision/VisionScreen.test.tsx`

**Interfaces:**
- Consumes: Task 1 hooks and types; Task 2 constants.
- Produces: `BoardPage({ items, page, children? }: { items: BoardItem[]; page: 0 | 1; children?: ReactNode })` — outer `.board-page` (aspect 3:4, labelled "Page <n>") with inner `.page-canvas` 600 × 800 scaled by `usePageScale(ref)` (width ÷ 600; 1 when `ResizeObserver` is missing); `BoardItemView({ item, editing?, selected?, ...handlers })` — absolutely placed with `transform: translate(<x>px, <y>px) translate(-50%, -50%) rotate(<r>deg) scale(<s>)`, `zIndex = z`; pictures `<img alt="">` at width 240 × `240 * aspect`, or a blank `.picture-missing` frame when the blob isn't found; words `.sticker.<style>` (+ `.tone-<tone>` for cards) with inline `style={{ maxWidth: WORDS_MAX_W }}` and CSS `width: max-content; overflow-wrap: anywhere`. `BoardSpread({ items, onPage? })` — two pages; on narrow screens a horizontal scroll-snap row with "Previous page"/"Next page" buttons and "Page 1 of 2"; side by side from 768px with a spine shadow.
- Screen: h1 `"<year> vision board"`; year buttons "Previous year"/"Next year" over the union of the current year and years that have boards (descending); default the current year (`todayLocal()`); empty year → `EmptyBoard`, "Pictures and words for the year you want." and button "Start your <year> board"; in December, when the current year is shown and next year has no board, a button "Start your <next> board" that starts it and switches to it; an "Edit" button when the year has a board (does nothing yet — Task 4).

- [ ] **Step 1: Write failing tests** (fake Date like `PosterWall.test.tsx`):
  - `an empty year offers to start its board` — 2026-12-16 → "Start your 2026 board"; click → h1 "2026 vision board" and an "Edit" button.
  - `shows her words and pictures` — board-2026 with a `strip` words item "abundance" on page 0 and a picture (blob added) on page 1 → text "abundance" inside region "Page 1"; an `img` inside "Page 2".
  - `a picture missing on this device shows a blank frame` (Review Focus 4) — picture item with unknown `blobId` → no crash, `.picture-missing` present.
  - `December offers next year's board early` — 2026-12-16, only board-2026 → "Start your 2027 board" → click → h1 "2027 vision board"; on 2026-11-10 that button is absent.
  - `on 1 January the new year starts empty and last year is one tap back` (Review Focus 2) — 2027-01-01 with board-2026 → "Start your 2027 board"; "Previous year" → h1 "2026 vision board" with its item.
  - `viewing shows no editing controls` — no "Add picture", no "Delete".
- [ ] **Step 2: Run** `npx vitest run src/vision` — Expected: FAIL.
- [ ] **Step 3: Implement**, plus styles: paper pages (`var(--paper)` with a faint texture and inner shadow), spine shadow between pages on wide screens, sticker styles per the spec table (`strip` DM Serif Display italic black on white strip; `hand` Caveat on white; `bold` Big Shoulders caps on white; `ink` white DM Sans bold caps on black; `pink` Caveat 700 pink `#e2457a` with a white outline via `text-shadow`; `card` padded block, tones sage `#6f8f72`, dusk `#3f4d72`, charcoal `#34302f`, blush `#efc9c3` with dark text on blush, light text otherwise).
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass (update `Home.test`/`App` tests only if they asserted the old "coming soon" vision page).
- [ ] **Step 5: Commit** "Show each year's vision board as an open book".

### Task 4: Editing boards

**Files:**
- Create: `src/vision/WordsSheet.tsx`, `src/vision/useItemGestures.ts`
- Modify: `src/vision/VisionScreen.tsx`, `src/vision/BoardItemView.tsx`, `src/vision/BoardSpread.tsx`, `src/lib/image.ts`, `src/theme.css`
- Test: `src/vision/VisionEdit.test.tsx`, `src/lib/image.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `imageSize(blob: Blob): Promise<{ w: number; h: number }>` in `src/lib/image.ts`; `WordsSheet({ initial?, onSubmit, onCancel })` — `role="dialog"` named "Words", textarea "Your words" (`maxLength={200}`), radio chips "Style" (six names), tone radio "Tone" only for Card, submit "Add" (new) or "Save" (editing), "Cancel".
- Behaviour: "Edit" → bar with "Add picture" (a `<label>` wrapping a hidden `input type=file accept="image/*"` with that accessible name), "Add words", "Done". In edit mode each item is a focusable button named "Picture" or `"Words: <text>"`; tapping selects it (outline, a "Resize or rotate" handle) and shows an action bar: "Bring to front", "Send to back", "Move to page <other>", "Edit words" (words only), "Delete" (soft delete + undo toast "Removed from your board"). Tapping empty page clears the selection. Arrow keys move the selected item 5 units; Delete/Backspace removes it. New items use `newPose(countOnPage, Math.random)` on the active page (the page last touched or scrolled to; page 0 by default), `z = frontZ(...)`, words `style: 'strip'` by default. Pictures: `compressImage(file, 1200)` → `putBlob` → `imageSize` → `aspect = h / w`; any failure → `role="alert"` "Couldn't add that photo. Try another." and nothing saved.
- Gestures (`useItemGestures`): track active pointers on the selected item in a `Map`; convert client points to page units with the page's bounding rect and scale; one pointer → `moveBy`; two pointers → `pinch` from the positions at the moment the second finger landed; the handle → `handleDrag` around the item centre. Keep a draft pose in state while the gesture runs; on the last `pointerup`/`pointercancel` call `updateItem` once. Call `setPointerCapture` only when it exists. Items get `touch-action: none` in edit mode only.

- [ ] **Step 1: Write failing tests** (`compressImage` and `imageSize` mocked; fake Date 2026-12-16; board-2026 started):
  - `adds words in the chosen style` — Edit → Add words → type "abundance" → "Paper strip" → Add → sticker "abundance" with class `strip` in "Page 1"; Done → no "Add words" button.
  - `Add waits for words and stops at 200 characters` (Review Focus 5) — Add disabled when empty; typing 210 characters leaves 200.
  - `a 200-character sticker stays within its width` — after adding 200 characters, the sticker element has `style.maxWidth === '280px'`.
  - `adds a picture with its shape` — upload a file; `imageSize` → 300 × 450 → saved item `aspect` 1.5, `kind 'picture'`, a blob row exists.
  - `a photo that can't be read says so` — `compressImage` rejects → alert "Couldn't add that photo. Try another."; no item saved.
  - `select, layer, move pages and delete with undo` — two items → select "Words: abundance" → "Bring to front" → its z is the highest; "Move to page 2" → saved `page: 1`; "Delete" → gone, toast "Removed from your board" → Undo → back.
  - `dragging moves it and saves once` — `fireEvent.pointerDown` on the item at (100,100), `pointerMove` (130,90), `pointerUp` → saved x +30, y −10 (scale 1 in jsdom); `updateItem` called once for the gesture.
  - `arrow keys nudge and stay on the page` (Review Focus 3) — item at x 598 → ArrowRight → x 600; ArrowUp → y −5; Delete key removes it.
  - `edit words changes text and style` — select → "Edit words" → sheet shows "abundance" → change to "gratitude", "Handwriting" → Save → sticker "gratitude" with class `hand`.
  - `image.test.ts`: `imageSize reads the width and height` (mock `createImageBitmap` → {width: 300, height: 450}).
- [ ] **Step 2: Run** `npx vitest run src/vision src/lib/image.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**, plus styles: the edit bar floats above the tab bar on phones (and sits under the heading on wide screens); selection outline dashed accent; the handle a 28px round paper button at the item's bottom-right; the words sheet a bottom sheet on phones and a centred dialog on wide screens; chips drawn in their own style.
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test` — Expected: all pass.
- [ ] **Step 5: Commit** "Let her arrange her vision board".

### Task 5: Home preview, real-browser check, ship

**Files:**
- Modify: `src/home/Home.tsx`, `src/theme.css`
- Test: `src/home/Home.test.tsx`

**Interfaces:**
- Consumes: `useBoards`, `useBoardItems`, `BoardPage`.
- Produces: the Home vision card (accessible name still contains "Vision board"): with this year's board → a mini spread of both pages (read-only `BoardPage`s) and "Your <year> board"; without → "Your dreams, on one page" and "Start your <year> board".

- [ ] **Step 1: Write failing test** `Home shows a preview of this year's board` — board-2026 with words "abundance" → the "Vision board" link contains "abundance" and "Your 2026 board"; with no board it shows "Start your 2026 board".
- [ ] **Step 2: Run** `npx vitest run src/home` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx tsc --noEmit && npm test && npm run build`, then a Playwright run against `vite preview` at 390 × 844 and 1440 × 900: start the 2026 board, add three word stickers and one picture (a generated canvas image), drag one with `page.mouse`, resize with the handle, reload and confirm the same positions, flip to page 2 on the phone; screenshot both sizes. Expected: no page errors; positions survive the reload.
- [ ] **Step 5: Commit** "Preview the vision board on Home", push `main`, wait for the deploy to succeed.

### Task 6: Her 2026 words (private, outside the repo)

**Files:** none in the repository. Work in the session scratchpad only.

- [ ] **Step 1:** Write a generator script in the scratchpad that emits a version-3 backup with empty `movies`/`diary`/`series`/`blobs`, board `board-2026`, and one `words` item for each text piece on her paper board (labels as `strip`/`hand`/`bold`/`ink`/`pink`, affirmation cards as `card` with a fitting tone), placed by mapping each piece's position in her photo onto the 600 × 800 page it sits on (left page → page 0, right page → page 1), with her tilt. Stable ids (uuid5 from the text).
- [ ] **Step 2:** Restore it in the built app with Playwright; Expected: "… and N vision board pieces."; screenshot both pages next to her photo and compare placement; restore again → 0 pieces (no duplicates).
- [ ] **Step 3:** Upload it to his Drive (private) as `vision-board-2026.json`, next to her journal backup.
