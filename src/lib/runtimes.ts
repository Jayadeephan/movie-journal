import { db } from '../db/db';
import { updateMovie } from '../db/movies';
import type { Movie } from '../types';
import { hasTmdb, movieRuntime } from './tmdb';

/** Whole hours of the films' known lengths. */
export function watchHours(list: Movie[]): number {
  return Math.round(list.reduce((sum, m) => sum + (m.runtime ?? 0), 0) / 60);
}

/** Saves one film's length after it's logged. Best effort: no length is fine. */
export async function attachRuntime(movieId: string, tmdbId: number): Promise<void> {
  try {
    const runtime = await movieRuntime(tmdbId);
    if (runtime) await updateMovie(movieId, { runtime });
  } catch {
    /* offline or TMDB down: tried again on a later app start */
  }
}

let running = false;

/** Fills in lengths for films found on TMDB that don't have one yet. Stops at the first failure (offline). */
export async function fillRuntimes(): Promise<void> {
  if (running || !hasTmdb()) return;
  running = true;
  try {
    const todo = (await db.movies.toArray()).filter((m) => !m.deletedAt && m.tmdbId && !m.runtime);
    for (const m of todo) {
      let runtime: number | undefined;
      try {
        runtime = await movieRuntime(m.tmdbId!);
      } catch {
        return;
      }
      if (runtime) await updateMovie(m.id, { runtime });
    }
  } finally {
    running = false;
  }
}
