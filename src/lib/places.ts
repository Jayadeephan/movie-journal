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
