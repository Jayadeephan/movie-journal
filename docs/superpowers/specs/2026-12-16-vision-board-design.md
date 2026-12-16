# Vision board — design

Date: 16-12-2026. Approved in conversation ("both": one board per year).

## Intent

Her paper journal has a vision board: a two-page spread packed edge to edge
with pictures, short cut-out word labels laid over them, and affirmation
cards. The Vision tab (today a "coming soon" page) becomes the digital home
for it, so her goals sit next to her journal and she sees them often.

It must feel like her paper board, not a design tool: an open book of
paper pages she arranges by hand.

## Goals

- One board per year. The tab opens on this year's board; earlier years stay
  to look back on (and can still be edited).
- Each board is an **open book with two portrait pages** (3:4). The same
  arrangement appears on every device, scaled to fit.
  - Phone: one page at a time; swipe (or ‹ ›) to turn. "Page 1 of 2".
  - iPad / laptop: both pages side by side with a spine shadow between.
- She adds **pictures** (from her photo library) and **words** (stickers in
  styles taken from her own board), then moves, resizes, rotates and layers
  them anywhere on the page.
- **Edit / Done**: viewing never moves anything. Every change saves as she
  makes it; Done just leaves edit mode.
- Starting a board: when the current year has none, "Start your <year> board".
  In December, a small link also offers to start next year's board early.
- Home's Vision card shows a small live preview of this year's board.
- Boards travel in the backup file (and later in Drive sync).

## Non-goals (v1)

- Templates, stock images, image search, stickers she didn't make.
- Cropping or filters on pictures.
- More than two pages per board.
- Undo history beyond the existing undo toast for a deleted item.
- Deleting a whole board (she can clear it item by item).

## Anti-goals

- Anything moving while she is only looking.
- Losing an arrangement (a refresh, a crash, a restore must never scramble it).
- Her board's words or pictures appearing in the public repository.

## Her 2026 board

Her real board's pictures are printouts and can't be rebuilt (the only photo
is too low-resolution to crop; image search is not reachable from the build
machine). Everything on it that is **text** — about 20 word labels and about
a dozen affirmation cards — is rebuilt as stickers and cards, placed roughly
where they sit on her paper pages (abundance, money and calm on page 1;
health, discipline, home and family on page 2). She adds the photos herself.

This is delivered as a **private restore file** (same route as her movies),
never as code: it is generated outside the repo and put in the gift-giver's
Drive.

## How it works

### Words styles (from her board)

| Style | Looks like | Her example |
|---|---|---|
| `strip` | italic serif, black on a white paper strip | "abundance", "gratitude" |
| `hand` | handwriting (Caveat), black on white | "8 hours of sleep" |
| `bold` | tall condensed capitals (Big Shoulders), black on white | "WALK MORE DAILY", "11:11" |
| `ink` | white capitals on a black strip | "STRONG. SOFT. UNSTOPPABLE." |
| `pink` | pink bubbly handwriting with a white outline | "main character energy" |
| `card` | a padded affirmation card in one of four tones: sage, dusk, charcoal, blush | "Patience is your power" |

The serif for `strip` is DM Serif Display (italic), added to the existing
Google Fonts link — the only new outside resource.

### Data

- `boards`: `{ id, year, createdAt, updatedAt, deletedAt? }` — one board per year, and its id is
  always `board-<year>` (builder's call), so a board started on one device and the same year's
  board from a restore file (or, later, sync) merge instead of duplicating.
- `boardItems`: `{ id, boardId, page (0|1), kind ('picture'|'words'), x, y, scale, rotate, z,
  blobId?, aspect? (pictures: height ÷ width), text?, style?, tone?, createdAt, updatedAt, deletedAt? }`.
- Positions are in **page units**: every page is a fixed 600 × 800 logical
  canvas; (x, y) is the item's centre. The page is drawn at 600 × 800 and
  scaled to the screen with one CSS transform, so text wraps and items land
  identically on every device.
- A picture's natural width is 240 units (height from `aspect`); words render
  at their natural width up to 280 units. Resizing changes `scale`
  (0.2–4); rotation is free, snapping to 0° within ±2.5°.
- Pictures are compressed (long edge 1200) and stored in the existing
  `blobs` table. Deleting an item is a soft delete with the undo toast.
- Dexie version 3 adds `boards: 'id, year, updatedAt'` and
  `boardItems: 'id, boardId, updatedAt'`.
- Backup format version 3 adds `boards` and `boardItems`; versions 1 and 2
  still restore. Merge rule unchanged (the newer `updatedAt` wins).

### Editing

- **Edit** shows a bar: + Picture, + Words, Done.
- Tap an item to select it: an outline, a round corner handle, and a small
  action bar: Bring to front, Send to back, Move to the other page, Edit words
  (words only), Delete.
- Drag moves (the centre stays on the page). The corner handle resizes and
  rotates together. On touch, two fingers on the selected item pinch to
  resize and twist to rotate.
- Keyboard: arrow keys nudge the selected item; Delete removes it.
- Words are 1–200 characters; Add stays disabled while the text is empty.
- A photo that can't be read shows "Couldn't add that photo. Try another." and nothing is added.
- After a restore, Settings adds "… and N vision board pieces" to its message when any came in.
- New items land in the middle of the page she is on, slightly tilted, on top.
- + Words opens a sheet: the text, a row of style chips drawn in each style,
  tone chips for cards, and Add / Save.

## Approaches considered

1. **Hand-rolled Pointer Events + CSS transforms on a fixed logical page** —
   chosen. No dependency, small, full control of the paper look; the gesture
   maths is a few pure functions that unit-test cleanly.
2. A gesture/transform library (e.g. Moveable) — fast to start, but heavy,
   its handles and styling fight the paper look, and pinch on iOS still needs
   care.
3. A canvas library (e.g. Konva) — smooth, but text styling, fonts and
   accessibility get much harder, and the board stops being ordinary page
   content.

## Left to the builder

(Calls already made by the builder are marked "builder's call" above.)

- Exact sticker typography, page texture and spine shadow within the app's look.
- How the spread scales on in-between widths (iPad portrait).
- Test approach: pure geometry functions, DB and backup round-trips, and
  component tests for view/edit flows; a Playwright check with real pointer
  drags before shipping.
