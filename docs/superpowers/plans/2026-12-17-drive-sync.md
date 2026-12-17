# Google Drive Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep every device's journal the same through the signed-in person's Google Drive app folder.

**Architecture:** The backup's validation and newer-wins merge move into a shared module used by both restore and sync. A small Drive REST client and a Google Identity Services token wrapper sit under `src/sync/`; a sync engine compares local rows with a remote `journal.json` and blob files; a React provider schedules syncs and feeds a Settings card and a top-bar "Tap to sync" button.

**Tech Stack:** React 19, Dexie 4 (`Dexie.on('storagemutated')`), fetch to Drive v3 REST, Google Identity Services script, Vitest + fake-indexeddb.

**Spec:** `docs/superpowers/specs/2026-12-17-drive-sync-design.md`

## Global Constraints

- Scope string: `https://www.googleapis.com/auth/drive.appdata email`.
- Client id from `import.meta.env.VITE_GOOGLE_CLIENT_ID`; empty → card text "Sync isn't set up on this copy of the app yet." and no other behaviour.
- Remote names: `journal.json`; blobs `blob-<id>`; parent `appDataFolder`.
- Merge: a row wins only if its `updatedAt` is newer; blobs are added if missing, never deleted.
- Copy: "Sync with Google Drive", "Sign in with Google", "Synced just now", "Syncing…", "Couldn't sync. Will try again.", "Tap to sync", "Sync now", "Sign out", "Delete my Drive copy"; sign-out choices "Keep the journal on this device" / "Remove it from this device"; delete confirm "Delete the journal copy in <email>'s Drive? This device keeps its journal." 
- localStorage key `mj-sync`: `{ email, token, expiresAt, lastSync }`.
- No new npm dependencies. Commits end with the session trailers; push to `main`.

## Review Focus

1. **Remote `journal.json` damaged or from a newer app version**: nothing local changes, status shows the error. Test in Task 2.
2. **Two devices editing**: a device whose changes were overwritten re-uploads them on its next sync. Test in Task 2.
3. **Token lapsed (401)**: status becomes "Tap to sync", no data touched. Test in Task 2/4.
4. **Sync's own writes don't loop**: a second sync with no new changes uploads nothing. Test in Task 2.
5. **Sign out → remove** clears every table; **keep** leaves rows. Test in Task 4.

---

### Task 1: Shared merge for restore and sync

**Files:** Create `src/lib/merge.ts`; Modify `src/lib/backup.ts`; Test `src/lib/merge.test.ts` (backup tests must still pass).

**Interfaces — Produces:**
- `interface JournalRows { movies: Movie[]; diary: DiaryEntry[]; series: Series[]; boards: Board[]; boardItems: BoardItem[] }`
- `parseJournal(data: unknown): JournalRows & { blobs: BackupBlob[]; exportedAt: string }` (the current `validate`, throwing the same messages)
- `mergeRows(rows: JournalRows): Promise<{ movies; entries; series; boardItems }>` — runs in its own rw transaction over the five tables, newer `updatedAt` wins.
- `localRows(): Promise<JournalRows>`; `fingerprint(rows: JournalRows): string` (sorted `table:id:updatedAt` joined by `\n`).

- [ ] Tests: `mergeRows keeps the newer row` (local newer stays, remote newer replaces, new rows added, counts right); `fingerprint ignores order` ; `fingerprint changes when a row's updatedAt changes`.
- [ ] Run `npx vitest run src/lib/merge.test.ts` — FAIL; implement by moving code out of `backup.ts`; `importAll` = `parseJournal` + `mergeRows` + blob add.
- [ ] `npx tsc --noEmit && npm test` — all pass. Commit "Share the merge rule between restore and sync".

### Task 2: Drive client and sync engine

**Files:** Create `src/sync/drive.ts`, `src/sync/engine.ts`; Test `src/sync/engine.test.ts`.

**Interfaces — Produces:**
- `class AuthLapsed extends Error`
- `interface Drive { list(): Promise<{ id: string; name: string; mimeType: string }[]>; read(id: string): Promise<Blob>; create(name: string, data: Blob): Promise<string>; update(id: string, data: Blob): Promise<void>; remove(id: string): Promise<void> }`
- `driveApi(token: string, fetcher = fetch): Drive` — `GET https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=nextPageToken,files(id,name,mimeType)&pageSize=1000` (follows `nextPageToken`), `GET …/files/<id>?alt=media`, multipart `POST https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart` with metadata `{ name, parents: ['appDataFolder'] }`, `PATCH https://www.googleapis.com/upload/drive/v3/files/<id>?uploadType=media`, `DELETE https://www.googleapis.com/drive/v3/files/<id>`; 401 → `AuthLapsed`; other non-OK → `Error('Drive said <status>')`.
- `syncOnce(drive: Drive): Promise<{ pulled: number; pushed: boolean; blobsUp: number; blobsDown: number }>`
- `deleteRemote(drive: Drive): Promise<void>` (removes every listed file).

- [ ] Tests with an in-memory fake `Drive`: first sync uploads `journal.json` and every blob; a remote newer movie is pulled and local newer stays; unchanged second sync → `pushed: false`, no `update` calls; remote blob missing locally is downloaded with its mime type; damaged remote `journal.json` → throws "This backup file is damaged." and local rows unchanged; overwritten-device heal: remote replaced with a file lacking a local row → next sync pushes again; `driveApi` turns a 401 into `AuthLapsed` and follows `nextPageToken` (fake fetcher).
- [ ] FAIL → implement → `npx tsc --noEmit && npm test` pass. Commit "Sync the journal with a Drive app folder".

### Task 3: Sign-in and scheduling

**Files:** Create `src/sync/auth.ts`, `src/sync/SyncProvider.tsx`; Modify `src/App.tsx`, `.github/workflows/deploy.yml` (env `VITE_GOOGLE_CLIENT_ID: ${{ vars.VITE_GOOGLE_CLIENT_ID }}`); Test `src/sync/SyncProvider.test.tsx`.

**Interfaces — Produces:**
- `auth.ts`: `clientId(): string`; `loadSession(): Session | null`; `saveSession(s)`, `clearSession()`; `tokenValid(s): boolean` (expiresAt − 60 s > now); `requestToken(hint?: string): Promise<{ token: string; expiresAt: number; email: string }>` — loads `https://accounts.google.com/gsi/client` once, `google.accounts.oauth2.initTokenClient({ client_id, scope, prompt: hint ? '' : 'consent', login_hint: hint, callback })`, then `GET https://www.googleapis.com/oauth2/v3/userinfo` for the email.
- `SyncProvider` context `useSync(): { state: 'off' | 'unconfigured' | 'needs-tap' | 'syncing' | 'synced' | 'error'; email?: string; lastSync?: string; signIn(): Promise<void>; syncNow(): Promise<void>; signOut(removeLocal: boolean): Promise<void>; deleteDriveCopy(): Promise<void> }`.
- Triggers: mount, `Dexie.on('storagemutated')` debounced 4000 ms, `visibilitychange` to visible, `online`. One sync at a time; a trigger during a sync queues one more. No valid token → `needs-tap` (never opens a popup without a tap). `AuthLapsed` → `needs-tap`.
- `TopBar` button "Tap to sync" shown only in `needs-tap`.

- [ ] Tests (engine and auth mocked, fake timers): signed out → `off`, no sync; valid session → syncs on mount → `synced`; a db write → one sync after 4 s, not before; expired token → `needs-tap`, `syncOnce` not called; tapping "Tap to sync" calls `requestToken(email)` then syncs; `AuthLapsed` from engine → `needs-tap`; two triggers during a running sync → exactly one more sync.
- [ ] FAIL → implement → pass. Commit "Sync automatically while signed in".

### Task 4: Settings card

**Files:** Create `src/settings/SyncCard.tsx`; Modify `src/settings/SettingsScreen.tsx`, `src/theme.css`; Test `src/settings/SyncCard.test.tsx`.

- [ ] Tests: unconfigured text; signed out shows "Sign in with Google"; synced shows email and "Synced just now"; Sign out → dialog with two choices → "Remove it from this device" empties movies/diary/series/boards/boardItems/blobs and clears `mj-sync`; "Keep the journal on this device" keeps rows; "Delete my Drive copy" asks with the exact confirm text and calls `deleteDriveCopy` only on confirm.
- [ ] FAIL → implement → `npx tsc --noEmit && npm test && npm run build`. Playwright smoke at 390×844 with routed Google endpoints (GIS stub + fake Drive) : sign in, add a movie, see "Synced just now", reload, no page errors. Commit "Add the Google Drive sync card", push `main`, wait for deploy.

### Task 5: His Google Cloud setup (user steps)

- [ ] Give the user the current steps to create the OAuth web client (origin `https://jayadeephan.github.io`, test users), get the client id, set repo variable `VITE_GOOGLE_CLIENT_ID` (via `gh api` once he shares the id), redeploy, and verify sign-in on his phone and Mac.
