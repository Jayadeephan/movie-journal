import type { Movie, Series, Venue } from '../types';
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
  return serviceChoices(recentPlaces(movies, 'streaming'));
}

/** Her recent places first (her spelling), then the usual services she hasn't used. */
export function serviceChoices(recent: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of [...recent, ...STREAMING_SERVICES]) {
    const key = p.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(p.trim());
  }
  return out;
}

export function recentSeriesPlaces(series: Series[], max = 6): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of series.filter((x) => !x.deletedAt).sort((a, b) => b.startedOn.localeCompare(a.startedOn))) {
    const name = s.place.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length === max) break;
  }
  return out;
}
