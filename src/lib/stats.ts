import type { Movie } from '../types';
import { alive, byNewest } from './order';

export function yearStats(
  movies: Movie[],
  year: number,
): { films: number; inTheatres: number; topPlace: string | null } {
  const list = movies.filter((m) => alive(m) && m.watchedOn.startsWith(`${year}-`)).sort(byNewest);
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
  };
}
