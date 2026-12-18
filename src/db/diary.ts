import { useLiveQuery } from 'dexie-react-hooks';
import type { DiaryEntry } from '../types';
import { newId } from '../lib/id';
import { db, now } from './db';

export type EntryInput = Omit<DiaryEntry, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

const newestFirst = (a: DiaryEntry, b: DiaryEntry) =>
  a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1;

export async function addEntry(input: EntryInput): Promise<DiaryEntry> {
  const ts = now();
  const e: DiaryEntry = { ...input, id: newId(), createdAt: ts, updatedAt: ts };
  await db.diary.add(e);
  return e;
}

// Read and write in one transaction, so quick changes never overwrite each other.
export function updateEntry(id: string, patch: Partial<EntryInput>): Promise<DiaryEntry> {
  return db.transaction('rw', db.diary, async () => {
    const old = await db.diary.get(id);
    if (!old) throw new Error('Entry not found');
    const e: DiaryEntry = { ...old, ...patch, updatedAt: now() };
    await db.diary.put(e);
    return e;
  });
}

export async function softDeleteEntry(id: string): Promise<void> {
  const ts = now();
  await db.diary.update(id, { deletedAt: ts, updatedAt: ts });
}

export async function restoreEntry(id: string): Promise<void> {
  const old = await db.diary.get(id);
  if (!old) return;
  const { deletedAt: _gone, ...rest } = old;
  void _gone;
  await db.diary.put({ ...rest, updatedAt: now() });
}

export async function listEntries(): Promise<DiaryEntry[]> {
  return (await db.diary.toArray()).filter((e) => !e.deletedAt).sort(newestFirst);
}

export function getEntry(id: string): Promise<DiaryEntry | undefined> {
  return db.diary.get(id);
}

export async function entriesForMovie(movieId: string): Promise<DiaryEntry[]> {
  return (await db.diary.where('movieId').equals(movieId).toArray())
    .filter((e) => !e.deletedAt)
    .sort(newestFirst);
}

export async function entriesForSeries(seriesId: string): Promise<DiaryEntry[]> {
  return (await db.diary.where('seriesId').equals(seriesId).toArray())
    .filter((e) => !e.deletedAt)
    .sort(newestFirst);
}

export function useEntries(): DiaryEntry[] | undefined {
  return useLiveQuery(listEntries);
}
