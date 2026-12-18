import { useLiveQuery } from 'dexie-react-hooks';
import type { WatchItem } from '../types';
import { newId } from '../lib/id';
import { db, now } from './db';

export type WishInput = Pick<WatchItem, 'title' | 'year' | 'tmdbId' | 'posterId'>;

export async function addWish(input: WishInput): Promise<WatchItem> {
  const ts = now();
  const w: WatchItem = { ...input, id: newId(), createdAt: ts, updatedAt: ts };
  await db.watchlist.add(w);
  return w;
}

export async function updateWish(id: string, patch: Partial<WishInput>): Promise<void> {
  await db.watchlist.update(id, { ...patch, updatedAt: now() });
}

/** Soft delete, so the removal travels to her other copies. */
export async function removeWish(id: string): Promise<void> {
  const ts = now();
  await db.watchlist.update(id, { deletedAt: ts, updatedAt: ts });
}

/** Newest wish first. */
export async function listWishes(): Promise<WatchItem[]> {
  return (await db.watchlist.toArray()).filter((w) => !w.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function useWishes(): WatchItem[] | undefined {
  return useLiveQuery(listWishes);
}
