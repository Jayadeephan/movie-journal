import { db } from '../db/db';
import { APP, VERSION, fingerprint, localRows, mergeRows, parseJournal, type JournalRows } from '../lib/merge';
import type { Drive } from './drive';

const JOURNAL = 'journal.json';
const BLOB = 'blob-';

export interface SyncResult { pulled: number; pushed: boolean; blobsUp: number; blobsDown: number }

/**
 * One round: take in Drive's newer edits, upload the journal if Drive's copy differs,
 * then swap missing photos both ways. Nothing is ever deleted, here or on Drive.
 */
export async function syncOnce(drive: Drive): Promise<SyncResult> {
  const files = await drive.list();
  const journal = files.find((f) => f.name === JOURNAL);

  let pulled = 0;
  let remote: string | null = null;
  if (journal) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(await (await drive.read(journal.id)).text());
    } catch {
      throw new Error('This backup file is damaged.');
    }
    const f = parseJournal(parsed);
    const rows: JournalRows = { movies: f.movies, diary: f.diary, series: f.series ?? [], boards: f.boards ?? [], boardItems: f.boardItems ?? [] };
    remote = fingerprint(rows);
    const c = await mergeRows(rows);
    pulled = c.movies + c.entries + c.series + c.boardItems;
  }

  const local = await localRows();
  const pushed = fingerprint(local) !== remote;
  if (pushed) {
    const body = new Blob([JSON.stringify({ app: APP, version: VERSION, exportedAt: new Date().toISOString(), ...local, blobs: [] })], { type: 'application/json' });
    if (journal) await drive.update(journal.id, body);
    else await drive.create(JOURNAL, body);
  }

  const remoteBlobs = new Map(files.filter((f) => f.name.startsWith(BLOB)).map((f) => [f.name.slice(BLOB.length), f]));
  const localIds = new Set((await db.blobs.toCollection().primaryKeys()) as string[]);

  let blobsUp = 0;
  for (const id of localIds) {
    if (remoteBlobs.has(id)) continue;
    const b = await db.blobs.get(id);
    if (!b) continue;
    await drive.create(`${BLOB}${id}`, new Blob([b.bytes], { type: b.type }));
    blobsUp++;
  }

  let blobsDown = 0;
  for (const [id, f] of remoteBlobs) {
    if (localIds.has(id)) continue;
    const data = await drive.read(f.id);
    const bytes = await data.arrayBuffer();
    if (!(await db.blobs.get(id))) await db.blobs.add({ id, type: f.mimeType || data.type, bytes, createdAt: new Date().toISOString() });
    blobsDown++;
  }

  return { pulled, pushed, blobsUp, blobsDown };
}

/** Remove every file the app keeps in this Drive. The device keeps its journal. */
export async function deleteRemote(drive: Drive): Promise<void> {
  for (const f of await drive.list()) await drive.remove(f.id);
}
