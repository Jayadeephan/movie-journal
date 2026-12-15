import type { Movie } from '../types';

export const alive = (m: Movie) => !m.deletedAt;

/** Newest watch first; same day → later-created first. */
export function byNewest(a: Movie, b: Movie): number {
  if (a.watchedOn !== b.watchedOn) return a.watchedOn < b.watchedOn ? 1 : -1;
  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
}
