# Series tab: design

Approved 15-12-2026.

## Why

Janani watches series as well as films. Today the journal only knows movies,
so her shows have nowhere to live. The Series tab should feel like the movie
wall: something she enjoys scrolling back through, not a tracker to keep up with.

## Goals

- Log a series one **season** at a time: title, season, service, start date,
  finish date, note, poster.
- See what she's **watching now** at a glance and mark a season finished in one tap.
- Look back at **finished** seasons on a poster wall grouped by month.
- Link a diary entry to a series, the way it can link to a movie.
- Home shows "Currently watching".

## Non-goals

- Episode-by-episode tracking or counts.
- Reminders, streaks or "you haven't watched in a while" nudges.
- Ratings.

## Anti-goals

- Anything that makes logging feel like a chore or makes an unfinished show
  feel like a failure.

## Approaches considered

1. **One entry per season, with start and finish dates (chosen).** Matches how
   people remember shows ("Panchayat S3, finished in June"), gives a natural
   "watching now" shelf, and stays quick to log.
2. **One entry per series, seasons inside it.** Tidier for long shows, but
   adding and editing gets more complex, and the month wall gets awkward when
   one show spans a year.
3. **One entry per sitting, like a movie.** Simple to build, but a ten-episode
   season would become ten log lines. Too much of a chore.

## Design

### Data

New `Series` record (new IndexedDB table `series`, Dexie schema version 2):
`id, title, year?, tmdbId?, posterId?, season?, place, startedOn, finishedOn?,
status ('watching' | 'finished' | 'dropped'), note?, createdAt, updatedAt, deletedAt?`.
`season` is optional (miniseries). `place` is the streaming service or channel.
`finishedOn` is set when the status becomes finished, and also when it becomes dropped (the day she stopped).

`DiaryEntry` gets an optional `seriesId`. An entry links to a movie or a series, not both.

Backup and restore include `series` (backup version 2; version 1 files still restore).
Soft delete with undo, same as movies.

### Series tab (`/series`)

- **Watching now**: a horizontal row of posters, each with season and service,
  and a **Finished** button that sets today as the finish date.
- **Finished**: poster wall grouped by the month she finished, same look as the
  Movies wall (2 per row on phones), with a short recap line per month
  ("3 seasons · mostly Netflix").
- Dropped seasons appear on the wall in the month she stopped, faded, with a small "Dropped" label.
- Empty state with a drawing and "Add a series you're watching".
- A floating + button adds a series.

### Add and edit

Title search against TMDB's TV search (posters, first-air year), season number
(optional), service chips (same list as movies plus "Other…"), started date
(default today), status (Watching / Finished / Dropped; finished asks for
the finish date, default today), note. Saves first, then fetches the poster in
the background, same as movies.

### Series detail (`/series/:id`)

A ticket-style card like the movie ticket: poster, title, "Season 3",
service, "Started 02-06-2026 · Finished 20-06-2026" (or "Watching since …"),
note, linked diary entries, "Write about this series", Edit, Delete,
and **Finished** / **Dropped** buttons while watching.

### Elsewhere

- Tab bar: Home, Movies, Series, Diary, Vision.
- Home: a "Currently watching" row of what she's watching, between Latest movie and On this day.
  "On this day" includes seasons finished on this day in earlier years.
- Diary: the link picker offers movies and series; the list shows the linked series.

## Left to the builder

Exact styling, icons and copy within the existing look; component structure;
test names.
