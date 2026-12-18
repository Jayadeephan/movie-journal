import { useLiveQuery } from 'dexie-react-hooks';
import type { Movie } from '../types';
import { newId } from '../lib/id';
import { db, now } from './db';

export type MovieInput = Omit<Movie, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

export async function addMovie(input: MovieInput): Promise<Movie> {
  const ts = now();
  const m: Movie = { ...input, id: newId(), createdAt: ts, updatedAt: ts };
  await db.movies.add(m);
  return m;
}

// Read and write in one transaction: two quick changes (stars, then heart) must not overwrite each other.
export function updateMovie(id: string, patch: Partial<MovieInput>): Promise<Movie> {
  return db.transaction('rw', db.movies, async () => {
    const old = await db.movies.get(id);
    if (!old) throw new Error('Movie not found');
    const m: Movie = { ...old, ...patch, updatedAt: now() };
    await db.movies.put(m);
    return m;
  });
}

export async function softDeleteMovie(id: string): Promise<void> {
  const ts = now();
  await db.movies.update(id, { deletedAt: ts, updatedAt: ts });
}

export async function restoreMovie(id: string): Promise<void> {
  const old = await db.movies.get(id);
  if (!old) return;
  const { deletedAt: _gone, ...rest } = old;
  void _gone;
  await db.movies.put({ ...rest, updatedAt: now() });
}

export async function listMovies(): Promise<Movie[]> {
  return (await db.movies.toArray()).filter((m) => !m.deletedAt);
}

export function getMovie(id: string): Promise<Movie | undefined> {
  return db.movies.get(id);
}

export function useMovies(): Movie[] | undefined {
  return useLiveQuery(listMovies);
}
