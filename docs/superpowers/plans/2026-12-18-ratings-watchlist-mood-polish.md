# Ratings, watchlist, mood and polish — plan

Approved in chat on 18-12-2026 ("Yes go ahead with all"). Design summary is the approval itself;
executed natively, pushed to main (user-authorized), one commit per task.

## Global constraints
- All new record fields are optional; old data and old backups keep working. Validators accept missing fields.
- No private journal data in the repo; tests use made-up titles.
- Every task: failing test first, then code, full `npx vitest run` + `npx tsc -b` green before commit.

## Tasks
1. **Data model.** `Movie`: `rating?` (0.5–5, steps of 0.5), `fav?`, `rewatch?`, `runtime?` (minutes, positive integer).
   `Series`: `rating?`, `fav?`. `DiaryEntry`: `mood?` ('great' | 'good' | 'okay' | 'low' | 'sad').
   New `WatchItem` table `watchlist` (Dexie v4: `id, updatedAt`) `{ id, title, year?, tmdbId?, posterId?, createdAt, updatedAt, deletedAt? }`.
   Backup/sync: `JournalRows.watchlist`, backup VERSION 4, old files without it still load. Validators reject bad values
   of the new fields (out-of-range rating, unknown mood) but accept them missing.
2. **Rating + heart.** `RatingInput` (stars drawn over a native range input 0–5 step 0.5, label "Rating") and `HeartToggle`
   (aria-pressed, "Favourite"). On Movie and Series forms, and editable straight from the ticket pages.
   Favourite posters on the walls get a small heart badge.
3. **Rewatch.** Movie form "Rewatch" toggle; ticket shows a "Rewatch" tag.
4. **Watch time.** `movieRuntime(tmdbId)` from TMDB `/movie/{id}`; saved after a movie is saved (best effort);
   one background fill per app start for movies with `tmdbId` and no `runtime`. Movies wall stats + Wrapped show hours.
5. **Wrapped cards.** "Your favourites" (hearted, else rated 4.5+; up to 3 posters), "Your comfort film" (most watched
   title, 2+ times, or marked rewatch), "Hours of films" (sum of known runtimes; "at least" when some are missing).
6. **Watchlist.** "Want to watch" shelf on the Movies tab with an add sheet (TMDB title search, poster saved).
   Tapping an item: "Watched it" opens Add a movie prefilled (title, year, tmdb, poster); saving removes the item.
   "Remove" soft-deletes it.
7. **Mood.** Five emoji choices in the diary editor; year dots take the colour of that day's mood.
8. **Prompts.** Empty diary body shows a prompt of the day as its placeholder (stable per date).
9. **Polish.** Poster zoom (View Transitions via React Router `viewTransition`, no extra slide when it runs);
   poster-coloured ticket pages (dominant colour from the poster → `--tint`); haptics (`navigator.vibrate`, guarded)
   on save/heart/tick/rating; heart burst + star fill animations; installed-app launch check (manifest colours, icons).
