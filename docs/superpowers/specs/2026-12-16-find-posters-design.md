# Find posters: design

Approved 16-12-2026 ("Add Find posters").

## Why

Her 2026 journal was imported from a backup with no posters, so her walls are
rows of plain title cards. Posters are what make the wall feel like hers.

## Goal

A "Find posters" screen that goes through every movie and series season without
a poster, one at a time. For each one it looks the title up on TMDB from her
device and shows the matches as posters. She taps the right one, or skips.
A wrong poster never gets saved without her choosing it.

## Non-goals

- Picking posters automatically without her approval.
- Changing the title she wrote. Only the poster, TMDB id and release year are saved.
- Remembering skips between visits. A skipped title comes back next time.

## Approaches considered

1. **One at a time, she picks from the matches (chosen).** Every poster is her choice; quick with one tap each.
2. **Auto-fill with the top match, she fixes the wrong ones.** Faster, but wrong posters land on her wall first.
3. **A grid of every title with its top match, approve all at once.** Fewer taps, but hard to check 100 items on a phone.

## Design

- Route `/posters`. A queue of every movie and series season that isn't deleted and has no poster, newest date first
  (movies by watched date, series by finish date, or start date while watching).
- Each step shows how many are left ("86 left"), her title, date and place, and up to 6 matches with posters
  (TMDB movie search for movies, TV search for series), each with title and year.
- Tap a match → poster downloaded and saved with its TMDB id and year → next item.
  If the download fails: "Couldn't get that poster. Try another, or skip." and she stays on the item.
- "Skip" → next item (skipped only for this visit).
- "Search a different name" → a text box to search again (for spelling differences).
- No matches → "No posters found for this name." with the same search box and Skip.
- Search fails (offline) → "Couldn't search right now. Check the internet and try again." with Skip.
- TMDB not set up → "Poster search isn't available in this copy of the app."
- Queue empty → "Every movie and series has a poster." with a link home.
- "Done for now" leaves at any time; progress is saved as she goes.
- Entry points: a card in Settings ("N without posters", button "Find posters"), and a small
  "Find posters for N" link at the top of the Movies and Series walls when any lack posters.

## Left to the builder

Styling within the existing look; component structure; thumbnail size.
