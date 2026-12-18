import { useLiveQuery } from 'dexie-react-hooks';
import type { Series } from '../types';
import { newId } from '../lib/id';
import { db, now } from './db';

export type SeriesInput = Omit<Series, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

export async function addSeries(input: SeriesInput): Promise<Series> {
  const ts = now();
  const s: Series = { ...input, id: newId(), createdAt: ts, updatedAt: ts };
  await db.series.add(s);
  return s;
}

/** A season back to "watching" loses its finish date, so it returns to the shelf. */
// Read and write in one transaction: two quick changes (stars, then heart) must not overwrite each other.
export function updateSeries(id: string, patch: Partial<SeriesInput>): Promise<Series> {
  return db.transaction('rw', db.series, async () => {
    const old = await db.series.get(id);
    if (!old) throw new Error('Series not found');
    const s: Series = { ...old, ...patch, updatedAt: now() };
    if (s.status === 'watching') delete s.finishedOn;
    await db.series.put(s);
    return s;
  });
}

const notBefore = (day: string, start: string) => (day < start ? start : day);

export async function finishSeries(id: string, today: string): Promise<Series> {
  const old = await db.series.get(id);
  if (!old) throw new Error('Series not found');
  return updateSeries(id, { status: 'finished', finishedOn: notBefore(today, old.startedOn) });
}

export async function dropSeries(id: string, today: string): Promise<Series> {
  const old = await db.series.get(id);
  if (!old) throw new Error('Series not found');
  return updateSeries(id, { status: 'dropped', finishedOn: notBefore(today, old.startedOn) });
}

export async function softDeleteSeries(id: string): Promise<void> {
  const ts = now();
  await db.series.update(id, { deletedAt: ts, updatedAt: ts });
}

export async function restoreSeries(id: string): Promise<void> {
  const old = await db.series.get(id);
  if (!old) return;
  const { deletedAt: _gone, ...rest } = old;
  void _gone;
  await db.series.put({ ...rest, updatedAt: now() });
}

export async function listSeries(): Promise<Series[]> {
  return (await db.series.toArray()).filter((s) => !s.deletedAt);
}

export function getSeries(id: string): Promise<Series | undefined> {
  return db.series.get(id);
}

export function useSeries(): Series[] | undefined {
  return useLiveQuery(listSeries);
}
