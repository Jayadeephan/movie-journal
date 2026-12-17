# Google Drive sync — design

Date: 17-12-2026. Approved in conversation ("Yes, build it").

## Intent

The journal lives in each browser (IndexedDB), so a second device starts
empty. Sync keeps every device the same through the signed-in person's own
Google Drive. He tests with his Gmail now; at handover she signs in with hers.

## Goals

- Settings card "Sync with Google Drive": Sign in with Google, status line
  ("Synced just now", "Syncing…", "Couldn't sync. Will try again."), the
  signed-in email, Sync now, Sign out, Delete my Drive copy.
- Syncs everything: movies, series, diary, vision boards and every stored
  photo/poster/picture (blobs).
- Automatic: on open, ~4 s after any change, when the app comes back to the
  front, when the network returns.
- Merge rule = restore's: a row wins only if its `updatedAt` is newer; soft
  deletes travel as rows. Signing in on a device with data merges, never wipes.
- Works offline as today; sync catches up later.
- Sign out asks: keep the journal on this device, or remove it from this device.
- Delete my Drive copy removes the app's files from that Drive (asks first).

## Non-goals

Sharing between two accounts, version history, a "choose which copy" screen,
real-time push.

## Anti-goals

- Losing data: a damaged or newer-version remote file never overwrites
  anything; nothing is deleted by sync.
- A sync loop or a sync on every keystroke.
- Her data leaving her Drive: no server of ours, client id is public, the
  token stays in the browser.

## Constraints (found, not chosen)

- GitHub Pages has no server, so it uses Google Identity Services' browser
  token model. Tokens last about an hour and Google documents no silent
  refresh; renewing needs a popup, which browsers allow only after a tap.
  So: while a token is valid, sync is automatic; when it has lapsed, a small
  "Tap to sync" button appears in the top bar and in Settings. One tap renews
  (no consent screen after the first time) and syncs.
- Scope `https://www.googleapis.com/auth/drive.appdata` (hidden app folder;
  listed by Google as non-sensitive) plus `email` for showing which account.
- The OAuth client id (public) comes from `VITE_GOOGLE_CLIENT_ID` at build
  time (GitHub repository variable). Without it the card says sync isn't set
  up yet and nothing else changes.

## Approaches

1. **Drive app folder, browser-only** — chosen: free, private to her, no
   server, reuses the backup format and merge rule.
2. Hosted database (Firebase/Supabase) — accounts and a third-party server;
   more work, data leaves her Drive.
3. Manual backup files only (today) — no automatic sync.

## How it works

- Remote layout in `appDataFolder`: `journal.json` (backup format v3 with
  `blobs: []`) and one file per blob named `blob-<id>` with the blob's mime type.
- One sync: list app files → if `journal.json` exists, download, validate
  (same validator as restore), merge rows → compare local rows with the
  remote file by `table:id:updatedAt`; upload `journal.json` only if they
  differ → upload blobs missing remotely → download blobs missing locally.
- Only one sync runs at a time; a trigger during a sync queues one more.
- Two devices racing self-heal: the next sync of the device whose changes
  were overwritten merges and uploads again.
- A 401 from Drive marks the token lapsed ("Tap to sync"); other failures
  show the error line and retry on the next trigger.
- Stored locally (localStorage `mj-sync`): signed-in flag, email, token and
  expiry, last sync time.

## Left to the builder

Exact copy beyond the lines above, debounce timing, styles.
