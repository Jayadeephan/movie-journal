import { db, type StoredBlob } from '../db/db';
import { APP, NOT_BACKUP, VERSION, mergeRows, parseJournal, type BackupFile } from './merge';

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64: string): ArrayBuffer {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out.buffer;
}

/** Everything, soft-deleted rows included, so a restore (or later a sync) knows what was removed. */
export async function exportAll(): Promise<Blob> {
  const [movies, diary, series, boards, boardItems, watchlist, blobs] = await Promise.all([
    db.movies.toArray(), db.diary.toArray(), db.series.toArray(), db.boards.toArray(), db.boardItems.toArray(), db.watchlist.toArray(), db.blobs.toArray(),
  ]);
  const file: BackupFile = {
    app: APP,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    movies,
    diary,
    series,
    boards,
    boardItems,
    watchlist,
    blobs: blobs.map((b) => ({ id: b.id, type: b.type, base64: toBase64(b.bytes), createdAt: b.createdAt })),
  };
  return new Blob([JSON.stringify(file)], { type: 'application/json' });
}

/** Merge a backup in: a row from the file wins only if it is newer. */
export async function importAll(file: File): Promise<{ movies: number; entries: number; series: number; boardItems: number }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error(NOT_BACKUP);
  }
  const f = parseJournal(parsed);
  let blobs: StoredBlob[];
  try {
    blobs = f.blobs.map((b) => ({ id: b.id, type: b.type ?? '', bytes: fromBase64(b.base64), createdAt: b.createdAt ?? f.exportedAt }));
  } catch {
    throw new Error('This backup file is damaged.');
  }
  const counts = await mergeRows({ movies: f.movies, diary: f.diary, series: f.series ?? [], boards: f.boards ?? [], boardItems: f.boardItems ?? [], watchlist: f.watchlist ?? [] });
  await db.transaction('rw', db.blobs, async () => {
    for (const b of blobs) {
      if (!(await db.blobs.get(b.id))) await db.blobs.add(b);
    }
  });
  return counts;
}
