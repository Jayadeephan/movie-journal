# Movie journal app — design

Date: 15-12-2026 · Status: approved 15-12-2026

No fixed delivery date. Everything ships together, built in this order:
(1) Movies + Diary working locally on one device, (2) Google Drive sync,
(3) vision board collage, (4) polish and real-device testing.

## Intent

A personal web app, built as a gift, that digitises a friend's paper journal.
Her book holds three things:

1. **A movie log** — a table of movie name, date watched, and where (theatre
   name or OTT service).
2. **A diary** — free writing about her days and memories.
3. **A vision board** — a collage of pictures, quotes and goals she arranges by hand.

The goal is not productivity. It is a thoughtful, beautiful thing that shows
she was listened to, and that she actually keeps using after the first week.
It must add what paper cannot (posters, stats, "this day last year", linking
a diary entry to a movie) without becoming homework.

We do **not** have her past entries and will not ask for them — they are
personal. She starts with an empty journal and fills it herself; the first
version is shown to her, and later versions follow her feedback.

## Goals

- Logging a movie takes under 30 seconds on her phone.
- Looking back is the joy: a poster wall by month, ticket-style entries, year stats.
- One journal shared across her phone, iPad and laptop.
- Her data is private to her — the builder/gift-giver cannot read it.
- Installable to the home screen so it feels like her own app.

## Non-goals (first version)

- Importing her past paper entries.
- Calendar view of movies (possible later as a toggle on the poster wall).
- Social features, sharing, public profiles.
- Native iOS/Android apps or app-store distribution.

## Anti-goals (a failure even if it works)

- Anything that nags: streaks, reminders, mood trackers, mandatory prompts.
- Any path by which the gift-giver (or anyone but her) can read her entries or photos.
- Losing her data — a journal that silently empties is worse than no app.
- A generic template look. It must feel designed for her.

## Constraints

- Runs in a browser on iPhone/iPad (Safari), Android if relevant, and laptop.
  Phone is the primary device; layouts must also be good on iPad and desktop.
- No server owned by the builder holds her data.
- Free to run: static hosting (GitHub Pages), free APIs only.
- The builder (the gift-giver) is an RPA developer, not a web specialist:
  prefer a mainstream, well-documented stack he can maintain.
- Dates shown as DD-MM-YYYY; stored as ISO 8601. Time zone Asia/Kolkata by default
  (use the device's local date for "today").

## Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Installable web app (PWA), data on device | Strongest privacy, no account, free; data is per-device and at risk if browser storage is cleared | **Chosen as the base** |
| B | Claude artifact with its per-user database | Least effort; she needs a Claude account and invite; uploaded photos visible to the owner | Rejected: friction and weaker privacy |
| C | Web app + builder-run cloud backend with login | Syncs everywhere; builder's server could read her data; most upkeep | Rejected |

Sync sub-decision (because she uses phone, iPad and laptop):

| | Option | Decision |
|---|---|---|
| 1 | Phone only; manual export/import to move devices | Rejected: she wants one journal everywhere |
| 2 | **Sync through a hidden app folder in her own Google Drive** | **Chosen** — private to her, works on all devices, doubles as backup |
| 3 | Builder-run server | Rejected (see C) |

## What she sees

Three sections in a bottom tab bar (phone) / side rail (iPad, laptop):
**Movies · Diary · Vision**. Visual direction from the approved mockups
(https://claude.ai/artifact/GEeXrTqxvtCagnGbtSnhJW): deep cinema-velvet maroon
ground, paper-coloured tickets, marquee-style display type (Big Shoulders
Display) with DM Sans body; coral marks theatre, teal marks streaming.
Final look is refined during the build; light and dark themes both supported.

### Movies

- **Home = poster wall** (mockup B). Top: year stats computed from her entries
  — films this year, how many in theatres, most-visited place. Below: posters
  grouped by month, newest first; each poster shows the date and place.
- **Tap a poster → ticket view** (mockup A): title, date, place, theatre/streaming,
  her optional note, and links to any diary entries that mention this movie.
  Edit and delete from here (delete asks for confirmation and offers undo).
- **Add a movie** (+ button):
  - Title with search-as-you-type against a movie database; picking a result
    attaches its poster and year. If not found, she can save the title anyway
    and gets a designed title card instead of a poster.
  - Date — defaults to today; can be changed.
  - Where — Theatre or Streaming toggle, plus place name. Places she has used
    before appear as one-tap chips ("PVR", "Netflix").
  - Note — optional, one or a few lines.
  - Rewatches are allowed: the same movie can be logged on different dates.
- **Year switcher** to browse previous years once they exist.

### Diary

- **List**: entries newest first, showing date, weekday, title or first line,
  and a small poster if linked to a movie.
- **Entry**: date (defaults to today), optional title, body text, optional
  linked movie (picked from movies she has logged), optional photos
  (up to 4 per entry). Text saves as she types.
- Plain text with line breaks is enough; no rich-text toolbar in v1.

### Vision board

- A **free collage**: she adds pictures (from her photo library) and quote
  cards (text she types, with a few type/colour styles), then drags, resizes,
  rotates and layers them anywhere.
- The board has **fixed proportions** (portrait, e.g. 3:4) so the same
  arrangement appears on every device, scaled to fit. Phone supports
  pinch-to-zoom for viewing and the same editing gestures; arranging is
  easiest on iPad/laptop.
- An explicit **Edit / Done** mode so viewing never moves things by accident.
- One board in v1. (Multiple boards — e.g. one per year — is a possible later addition.)

### Settings / about

- Google Drive sign-in status and last sync time.
- Export everything to a file and import from a file (second safety net).
- Optional app PIN. It is described to her honestly as a casual lock against
  someone scrolling her phone, not encryption.
- Credits, including the movie-database attribution its terms require.

### Empty states

She starts empty, so each section's first screen is designed: a warm invitation
to add the first movie / write the first entry / pin the first picture. No
sample data is shown in her app.

## How it is built

- **Type:** static Progressive Web App, installable to the home screen,
  works offline.
- **Hosting:** GitHub Pages (public repo is fine — code is public, her data never is).
- **Local storage:** IndexedDB on each device is the working copy, so the app
  is fast and works offline. Call `navigator.storage.persist()` on start.
- **Sync:** Google Drive `appDataFolder` via the `drive.appdata` scope, signed
  in with Google Identity Services in the browser (no backend). Each device
  pushes local changes and pulls others'. Photos are stored as files in the
  same hidden folder.
- **Posters:** looked up from TMDB by title. Only the title she types is sent.
  The chosen poster image is saved locally (and synced) so the wall works
  offline and does not depend on TMDB later.

### Verified so far (15-12-2026)

- `drive.appdata` is a **non-sensitive** scope; it still requires Google's
  basic app verification for a published app.
  Sources: [Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth),
  [appDataFolder guide](https://developers.google.com/workspace/drive/api/guides/appdata).
- Safari's 7-day cap on script-written storage has a carve-out for home-screen
  web apps, and `navigator.storage.persist()` is the supported way to ask for
  protection from eviction — but reports show behaviour has varied across iOS
  versions, so device testing is required.
  Sources: [WebKit storage policy](https://webkit.org/?p=14403),
  [WebKit bug 209501](https://bugs.webkit.org/show_bug.cgi?id=209501),
  [MDN storage quotas](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).
- TMDB API is free for **non-commercial** use with attribution.
  Sources: [TMDB FAQ](https://developer.themoviedb.org/docs/faq),
  [TMDB API terms](https://themoviedb.org/api-terms-of-use).

### Unverified — to check before or during the build

- Whether a personal app with one user can stay in Google's "testing"
  publishing mode with her added as a test user, and what consent screen she
  sees. [Unverified]
- How often the browser-only Google sign-in must be renewed on each device
  (access tokens are short-lived) and how to make that painless. [Unverified]
- Whether Google's Drive terms place any restriction on using appDataFolder
  for sync/backup (one unanswered developer-forum question raised it). [Unverified]

### Sign-in renewal (designer's call, pending verification)

The app always works fully from local storage; sync is a bonus layer that
must never block her. If the browser-only Google sign-in expires and cannot be
renewed silently, sync pauses and a quiet "Tap to sync" appears in the header —
no pop-ups, no repeated prompts. Sync runs on app open and after edits while
signed in. A small token-only server function is **not** used unless the
builder proves the quiet-tap approach is unworkable, and then only after
asking the gift-giver.

### Privacy level (designer's call)

"The gift-giver cannot read her data" is meant at the **policy level**: no
server of his holds her data and it lives in her own Google Drive. It is not
end-to-end encrypted — whoever deploys the app's code could, in principle,
ship code that reads it. Encryption with her own passphrase is rejected for v1
because a forgotten passphrase would lose her journal (conflicts with the
"never lose her data" anti-goal). She is told this plainly in the About screen.

### Handover

Not a surprise: she knows the app is being built and will try it and give
feedback. So her Google account can be added as a test user before handover,
and she can help test on her own iPhone/iPad.

## Decided

- PWA, local-first, synced via her own Google Drive app folder.
- Movies home = poster wall; tap → ticket view; calendar view out of v1.
- Movie fields: title (+ poster), date, theatre/streaming + place, optional note.
- Diary entries stand alone, optionally linked to a movie, optional photos.
- Vision board = free collage on a fixed-proportion board, one board in v1.
- No streaks, prompts or mood tracking.
- She starts empty; no import of past entries.

## Left to the builder

- Front-end framework, IndexedDB wrapper, PWA tooling, collage interaction
  library — choose mainstream, well-documented options.
- Sync conflict rule (e.g. last-edit-wins per item, with deletions recorded),
  file layout inside the app folder, and how photos are compressed.
- Exact visual polish within the approved direction, including the dark theme
  and the diary/vision screens (mock up before building them).
- App name and icon (the gift-giver may want to choose — ask him).
- Testing approach, including real-device tests on iPhone/iPad Safari.
