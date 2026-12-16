import type { Board, BoardItem, DiaryEntry, Movie, Series } from '../types';
import { db, type StoredBlob } from '../db/db';

const APP = 'movie-journal';
const VERSION = 3;
const NOT_BACKUP = "This isn't a journal backup file";

interface BackupFile {
  app: string;
  version: number;
  exportedAt: string;
  movies: Movie[];
  diary: DiaryEntry[];
  /** Absent in version 1 files. */
  series?: Series[];
  /** Absent in version 1 and 2 files. */
  boards?: Board[];
  boardItems?: BoardItem[];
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
  const [movies, diary, series, boards, boardItems, blobs] = await Promise.all([
    db.movies.toArray(), db.diary.toArray(), db.series.toArray(), db.boards.toArray(), db.boardItems.toArray(), db.blobs.toArray(),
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

const isSeries = (r: unknown): r is Series => {
  if (!isRow(r)) return false;
  const s = r as unknown as Series;
  return (
    str(s.title) && str(s.place) && str(s.createdAt) && str(s.startedOn) && ISO_DAY.test(s.startedOn) &&
    (s.finishedOn === undefined || (str(s.finishedOn) && ISO_DAY.test(s.finishedOn))) &&
    (s.status === 'watching' || s.status === 'finished' || s.status === 'dropped') &&
    (s.season === undefined || typeof s.season === 'number')
  );
};

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const STYLES = ['strip', 'hand', 'bold', 'ink', 'pink', 'card'];
const TONES = ['sage', 'dusk', 'charcoal', 'blush'];

const isBoard = (r: unknown): r is Board => {
  if (!isRow(r)) return false;
  const b = r as unknown as Board;
  return str(b.createdAt) && num(b.year);
};

const isBoardItem = (r: unknown): r is BoardItem => {
  if (!isRow(r)) return false;
  const i = r as unknown as BoardItem;
  if (!(str(i.boardId) && str(i.createdAt) && (i.page === 0 || i.page === 1))) return false;
  if (![i.x, i.y, i.scale, i.rotate, i.z].every(num)) return false;
  if (i.kind === 'picture') return str(i.blobId) && (i.aspect === undefined || num(i.aspect));
  if (i.kind === 'words') return str(i.text) && STYLES.includes(i.style as string) && (i.tone === undefined || TONES.includes(i.tone));
  return false;
};

function validate(data: unknown): BackupFile {
  const f = data as BackupFile;
  if (!f || typeof f !== 'object' || f.app !== APP) throw new Error(NOT_BACKUP);
  if (f.version !== 1 && f.version !== 2 && f.version !== VERSION) throw new Error('This backup is from a newer version of the app. Update the app, then try again.');
  if (!Array.isArray(f.movies) || !Array.isArray(f.diary) || !Array.isArray(f.blobs)) throw new Error(NOT_BACKUP);
  if (f.series === undefined) f.series = [];
  if (!Array.isArray(f.series)) throw new Error(NOT_BACKUP);
  if (f.boards === undefined) f.boards = [];
  if (f.boardItems === undefined) f.boardItems = [];
  if (!Array.isArray(f.boards) || !Array.isArray(f.boardItems)) throw new Error(NOT_BACKUP);
  if (!f.boards.every(isBoard) || !f.boardItems.every(isBoardItem)) throw new Error('This backup file is damaged.');
  if (!f.movies.every(isMovie) || !f.diary.every(isEntry) || !f.series.every(isSeries)) throw new Error('This backup file is damaged.');
  if (!f.blobs.every((b) => b && typeof b.id === 'string' && typeof b.base64 === 'string')) throw new Error('This backup file is damaged.');
  return f;
}

/** Merge a backup in: a row from the file wins only if it is newer. All or nothing. */
export async function importAll(file: File): Promise<{ movies: number; entries: number; series: number; boardItems: number }> {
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
  let series = 0;
  let boardItems = 0;
  await db.transaction('rw', [db.movies, db.diary, db.series, db.boards, db.boardItems, db.blobs], async () => {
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
    for (const s of f.series ?? []) {
      const old = await db.series.get(s.id);
      if (!old || s.updatedAt > old.updatedAt) {
        await db.series.put(s);
        series++;
      }
    }
    for (const b of f.boards ?? []) {
      const old = await db.boards.get(b.id);
      if (!old || b.updatedAt > old.updatedAt) await db.boards.put(b);
    }
    for (const i of f.boardItems ?? []) {
      const old = await db.boardItems.get(i.id);
      if (!old || i.updatedAt > old.updatedAt) {
        await db.boardItems.put(i);
        boardItems++;
      }
    }
    for (const b of blobs) {
      if (!(await db.blobs.get(b.id))) await db.blobs.add(b);
    }
  });
  return { movies, entries, series, boardItems };
}
