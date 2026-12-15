import type { Movie } from '../types';
import { alive, byNewest } from './order';

export interface PeriodStats {
  films: number;
  inTheatres: number;
  topPlace: string | null;
  /** How many films were at topPlace. */
  topCount: number;
}

export function yearStats(movies: Movie[], year: number): PeriodStats {
  return periodStats(movies, `${year}-`);
}

/** Stats for every movie whose watchedOn starts with prefix ("2026-" a year, "2026-12" a month). */
export function periodStats(movies: Movie[], prefix: string): PeriodStats {
  const list = movies.filter((m) => alive(m) && m.watchedOn.startsWith(prefix)).sort(byNewest);
  // Most recent first, so the first time we meet a place is its latest spelling and latest use.
  const places = new Map<string, { name: string; count: number; rank: number }>();
  list.forEach((m, rank) => {
    const name = m.place.trim();
    if (!name) return;
    const key = name.toLowerCase();
    const p = places.get(key);
    if (p) p.count += 1;
    else places.set(key, { name, count: 1, rank });
  });
  let top: { name: string; count: number; rank: number } | null = null;
  for (const p of places.values()) {
    if (!top || p.count > top.count || (p.count === top.count && p.rank < top.rank)) top = p;
  }
  return {
    films: list.length,
    inTheatres: list.filter((m) => m.venue === 'theatre').length,
    topPlace: top ? top.name : null,
    topCount: top ? top.count : 0,
  };
}

/** One line for a month header, e.g. "3 films · 2 in theatres · mostly INOX". */
export function recapLine({ films, inTheatres, topPlace, topCount }: PeriodStats): string {
  if (films === 1) return topPlace ? `1 film · ${topPlace}` : '1 film';
  const parts = [`${films} films`];
  if (inTheatres > 0) parts.push(`${inTheatres} in theatres`);
  if (topPlace && topCount >= 2) parts.push(`mostly ${topPlace}`);
  return parts.join(' · ');
}
