# Home page: today's reminder, year in dots, Wrapped

**Status:** approved 17-12-2026 (first three of the five home page ideas; the
"where she watches" bar and this month's poster strip come later, in their own design).

## Why

The app is a gift for Janani. These three pieces make Home feel personal every
time she opens it: a line from her own vision board, her year drawn as dots, and
a year-end "Wrapped" to tap through at handover (the end of 2026).

## Goals

- **Today's reminder:** one of her vision board's words, a different one each day.
- **Year in dots:** every day of the year as a dot, lit when she watched or wrote.
- **2026 Wrapped:** tap-through story cards with one big fact each (user's pick
  over a single scrolling page: "feels like an event, not a report").

## Non-goals

- No sharing or saving Wrapped as an image.
- No new data entry; everything comes from what is already in the journal.
- No auto-advancing slides.

## Anti-goals

- It must never look broken or empty for a new user: each piece hides itself
  when it has nothing to show.
- Her private words, titles and photos never go into the repo (tests use made-up data).

## Approaches considered

- **Wrapped:** A. story cards (picked); B. one scrolling stats page (simpler, reads like a report).
- **Dots layout:** 12 month rows of up to 31 dots (picked, my call: readable on a
  360 px phone); a GitHub-style 53-week grid would make dots about 5 px on a phone.
- **Reminder pick:** stable daily rotation (picked, my call), so it doesn't change
  on every reload; random per load was rejected for that reason.

## Design

### Home order

1. Greeting (as today)
2. **Today's reminder** (new)
3. **Wrapped banner** (new, seasonal)
4. Quick buttons, Latest movie (as today)
5. **Year in dots** (new)
6. Currently watching, On this day, Month so far, Vision board (as today)

### Today's reminder

- Source: the current year's board, `kind: 'words'` items with non-blank text,
  not deleted. None → the section isn't shown.
- Pick: stable for the day. Sort the words by id, then index =
  hash(today's date) mod count, so the order isn't the board's order and the
  same day always shows the same words.
- Look: a small card in the handwritten font (`--hand`), kicker "Today's reminder",
  the words, and a link to `/vision`. Line breaks in the words become spaces.

### Year in dots

- Heading "<year> in dots" and a line "<N> days with a story".
- 12 rows (Jan–Dec), each with a 3-letter month label and one dot per day of that month.
- Dot colour by priority when a day has several: movie (`--coral`) > series
  (`--teal`) > diary (soft `--muted`). Empty past days are faint outlines; future
  days are fainter still. Today has a ring.
- A series lights the days it was started and finished.
- Each lit dot is a button labelled for screen readers ("12 October: Salt Road").
  Tapping it shows one line under the grid: date (DD-MM-YYYY) and what happened,
  each title linking to its page. Tapping again or another dot replaces it.
- Hidden when the year has no lit days.

### Wrapped

- **Banner on Home** from 1 December to 31 January: "Your <year>, wrapped"
  (in January it's the year just ended). Shown only if that year has at least one movie.
- **Route** `/wrapped/:year`: full-screen, dark, over the tab bar.
  Progress bars at the top, a close button (back to Home), tap the right
  two-thirds to go forward, the left third to go back; arrow keys too.
  The last card's forward tap closes it.
- **Cards** (a card with nothing to say is skipped):
  1. "<Name>'s <year>, wrapped" (or "Your <year>, wrapped" with no name).
  2. Films: total, with theatre vs streaming split.
  3. Busiest month: month name and its count.
  4. Favourite place: top place and count (skipped if fewer than 2 there).
  5. Series: shows finished that year, counting shows, not seasons
     ("3 shows"), matching the recap rule.
  6. First and latest film: two posters (title cards when no poster).
  7. Closing: one of her vision board words (the same picker, seeded with the year)
     and "Here's to <year + 1>." Skipped words → just the line.

## Constraints

- Stack as is: React 19, TypeScript strict, Dexie live queries, HashRouter, Vitest.
- Dates shown as DD-MM-YYYY; date logic in Asia/Kolkata local dates (`todayLocal`, `parseLocal`).
- Respect `prefers-reduced-motion` for card transitions.
- Works offline; no new dependencies.

## Left to the builder

Exact spacing, animation, the hash function, file names, and tests.
