import type { Board, BoardItem, DiaryEntry, Movie, Series } from '../types';
import type { EntityTable } from 'dexie';
import { db } from '../db/db';

export const APP = 'movie-journal';
export const VERSION = 3;
export const NOT_BACKUP = "This isn't a journal backup file";

export interface BackupBlob { id: string; type: string; base64: string; createdAt?: string }

export interface BackupFile {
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
  blobs: BackupBlob[];
}

/** The journal's records, without photos. Soft-deleted rows included, so removals travel too. */
export interface JournalRows {
  movies: Movie[];
  diary: DiaryEntry[];
  series: Series[];
  boards: Board[];
  boardItems: BoardItem[];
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
const FRAMES = ['none', 'polaroid', 'tape'];
const STICKERS = ['star', 'heart', 'sparkle', 'film', 'moon', 'flower', 'sun', 'ticket'];

const isBoard = (r: unknown): r is Board => {
  if (!isRow(r)) return false;
  const b = r as unknown as Board;
  const pages = (b as { pages?: unknown }).pages;
  return str(b.createdAt) && num(b.year) && (pages === undefined || (Number.isInteger(pages) && (pages as number) >= 2 && (pages as number) <= 6));
};

const isBoardItem = (r: unknown): r is BoardItem => {
  if (!isRow(r)) return false;
  const i = r as unknown as BoardItem;
  if (!(str(i.boardId) && str(i.createdAt) && Number.isInteger(i.page) && i.page >= 0 && i.page <= 5)) return false;
  if (![i.x, i.y, i.scale, i.rotate, i.z].every(num)) return false;
  if (i.kind === 'picture') return str(i.blobId) && (i.aspect === undefined || num(i.aspect)) && (i.frame === undefined || FRAMES.includes(i.frame));
  if (i.kind === 'sticker') return STICKERS.includes(i.sticker as string);
  if (i.kind === 'words') return str(i.text) && STYLES.includes(i.style as string) && (i.tone === undefined || TONES.includes(i.tone));
  return false;
};

/** Checks a backup or sync file and fills the tables older versions lack. Throws a message she can read. */
export function parseJournal(data: unknown): BackupFile {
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

export async function localRows(): Promise<JournalRows> {
  const [movies, diary, series, boards, boardItems] = await Promise.all([
    db.movies.toArray(), db.diary.toArray(), db.series.toArray(), db.boards.toArray(), db.boardItems.toArray(),
  ]);
  return { movies, diary, series, boards, boardItems };
}

/** One line per row (table:id:updatedAt), sorted: equal when two copies hold the same versions. */
export function fingerprint(rows: JournalRows): string {
  const lines: string[] = [];
  for (const [table, list] of Object.entries(rows) as [string, { id: string; updatedAt: string }[]][]) {
    for (const r of list) lines.push(`${table}:${r.id}:${r.updatedAt}`);
  }
  return lines.sort().join('\n');
}

/** A row from elsewhere wins only if it is newer. All or nothing. */
export async function mergeRows(rows: JournalRows): Promise<{ movies: number; entries: number; series: number; boardItems: number }> {
  const counts = { movies: 0, entries: 0, series: 0, boardItems: 0 };
  await db.transaction('rw', [db.movies, db.diary, db.series, db.boards, db.boardItems], async () => {
    const put = async <T extends { id: string; updatedAt: string }>(table: EntityTable<T, 'id'>, list: T[]) => {
      let n = 0;
      for (const r of list) {
        const old = (await table.where('id').equals(r.id).first()) as T | undefined;
        if (!old || r.updatedAt > old.updatedAt) {
          await table.put(r);
          n++;
        }
      }
      return n;
    };
    counts.movies = await put(db.movies, rows.movies);
    counts.entries = await put(db.diary, rows.diary);
    counts.series = await put(db.series, rows.series);
    await put(db.boards, rows.boards);
    counts.boardItems = await put(db.boardItems, rows.boardItems);
  });
  return counts;
}
