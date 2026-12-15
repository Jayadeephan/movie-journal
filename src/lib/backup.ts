import type { DiaryEntry, Movie } from '../types';
import { db, type StoredBlob } from '../db/db';

const APP = 'movie-journal';
const VERSION = 1;
const NOT_BACKUP = "This isn't a journal backup file";

interface BackupFile {
  app: string;
  version: number;
  exportedAt: string;
  movies: Movie[];
  diary: DiaryEntry[];
  blobs: { id: string; type: string; base64: string; createdAt?: string }[];
}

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
  const [movies, diary, blobs] = await Promise.all([db.movies.toArray(), db.diary.toArray(), db.blobs.toArray()]);
  const file: BackupFile = {
    app: APP,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    movies,
    diary,
    blobs: blobs.map((b) => ({ id: b.id, type: b.type, base64: toBase64(b.bytes), createdAt: b.createdAt })),
  };
  return new Blob([JSON.stringify(file)], { type: 'application/json' });
}

const isRow = (r: unknown): r is { id: string; updatedAt: string } =>
  !!r && typeof r === 'object' && typeof (r as { id: unknown }).id === 'string' && typeof (r as { updatedAt: unknown }).updatedAt === 'string';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown) => typeof v === 'string';

const isMovie = (r: unknown): r is Movie => {
  if (!isRow(r)) return false;
  const m = r as unknown as Movie;
  return str(m.title) && str(m.place) && str(m.createdAt) && str(m.watchedOn) && ISO_DAY.test(m.watchedOn) && (m.venue === 'theatre' || m.venue === 'streaming');
};

const isEntry = (r: unknown): r is DiaryEntry => {
  if (!isRow(r)) return false;
  const e = r as unknown as DiaryEntry;
  return str(e.body) && str(e.createdAt) && str(e.date) && ISO_DAY.test(e.date) && Array.isArray(e.photoIds) && e.photoIds.every(str);
};

function validate(data: unknown): BackupFile {
  const f = data as BackupFile;
  if (!f || typeof f !== 'object' || f.app !== APP) throw new Error(NOT_BACKUP);
  if (f.version !== VERSION) throw new Error('This backup is from a newer version of the app. Update the app, then try again.');
  if (!Array.isArray(f.movies) || !Array.isArray(f.diary) || !Array.isArray(f.blobs)) throw new Error(NOT_BACKUP);
  if (!f.movies.every(isMovie) || !f.diary.every(isEntry)) throw new Error('This backup file is damaged.');
  if (!f.blobs.every((b) => b && typeof b.id === 'string' && typeof b.base64 === 'string')) throw new Error('This backup file is damaged.');
  return f;
}

/** Merge a backup in: a row from the file wins only if it is newer. All or nothing. */
export async function importAll(file: File): Promise<{ movies: number; entries: number }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error(NOT_BACKUP);
  }
  const f = validate(parsed);
  let blobs: StoredBlob[];
  try {
    blobs = f.blobs.map((b) => ({ id: b.id, type: b.type ?? '', bytes: fromBase64(b.base64), createdAt: b.createdAt ?? f.exportedAt }));
  } catch {
    throw new Error('This backup file is damaged.');
  }
  let movies = 0;
  let entries = 0;
  await db.transaction('rw', db.movies, db.diary, db.blobs, async () => {
    for (const m of f.movies) {
      const old = await db.movies.get(m.id);
      if (!old || m.updatedAt > old.updatedAt) {
        await db.movies.put(m);
        movies++;
      }
    }
    for (const e of f.diary) {
      const old = await db.diary.get(e.id);
      if (!old || e.updatedAt > old.updatedAt) {
        await db.diary.put(e);
        entries++;
      }
    }
    for (const b of blobs) {
      if (!(await db.blobs.get(b.id))) await db.blobs.add(b);
    }
  });
  return { movies, entries };
}
