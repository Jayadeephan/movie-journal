import type { Movie, Venue } from '../types';
import { alive, byNewest } from './order';

export function recentPlaces(movies: Movie[], venue: Venue, max = 6): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of movies.filter((x) => alive(x) && x.venue === venue).sort(byNewest)) {
    const name = m.place.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length === max) break;
  }
  return out;
}

/** Ready-made choices for India; Sun NXT and aha cover Tamil and Telugu films. */
export const STREAMING_SERVICES = ['Netflix', 'Prime Video', 'JioHotstar', 'YouTube', 'SonyLIV', 'ZEE5', 'Sun NXT', 'aha', 'Apple TV+'];

/** Her own recent services first (as she spelled them), then the usual ones she hasn't used. */
export function streamingChoices(movies: Movie[]): string[] {
  const mine = recentPlaces(movies, 'streaming');
  const seen = new Set(mine.map((p) => p.toLowerCase()));
  return [...mine, ...STREAMING_SERVICES.filter((s) => !seen.has(s.toLowerCase()))];
}
