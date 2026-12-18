import Dexie, { type EntityTable } from 'dexie';
import type { Board, BoardItem, DiaryEntry, Movie, Series, WatchItem } from '../types';

/** Bytes are stored as ArrayBuffer + type: plain data survives every browser's structured clone. */
export interface StoredBlob {
  id: string;
  type: string;
  bytes: ArrayBuffer;
  createdAt: string;
}

export const db = new Dexie('movie-journal') as Dexie & {
  movies: EntityTable<Movie, 'id'>;
  diary: EntityTable<DiaryEntry, 'id'>;
  blobs: EntityTable<StoredBlob, 'id'>;
  series: EntityTable<Series, 'id'>;
  boards: EntityTable<Board, 'id'>;
  boardItems: EntityTable<BoardItem, 'id'>;
  watchlist: EntityTable<WatchItem, 'id'>;
};

db.version(1).stores({
  movies: 'id, watchedOn, updatedAt',
  diary: 'id, date, movieId, updatedAt',
  blobs: 'id',
});

db.version(2).stores({
  movies: 'id, watchedOn, updatedAt',
  diary: 'id, date, movieId, seriesId, updatedAt',
  blobs: 'id',
  series: 'id, status, startedOn, finishedOn, updatedAt',
});

db.version(3).stores({
  movies: 'id, watchedOn, updatedAt',
  diary: 'id, date, movieId, seriesId, updatedAt',
  blobs: 'id',
  series: 'id, status, startedOn, finishedOn, updatedAt',
  boards: 'id, year, updatedAt',
  boardItems: 'id, boardId, updatedAt',
});

db.version(4).stores({
  movies: 'id, watchedOn, updatedAt',
  diary: 'id, date, movieId, seriesId, updatedAt',
  blobs: 'id',
  series: 'id, status, startedOn, finishedOn, updatedAt',
  boards: 'id, year, updatedAt',
  boardItems: 'id, boardId, updatedAt',
  watchlist: 'id, updatedAt',
});

export async function openDb(): Promise<{ ok: true } | { ok: false; reason: string }> {
  try {
    await db.open();
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) };
  }
}

export async function requestPersist(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* not supported */
  }
  return false;
}

export const now = () => new Date().toISOString();
