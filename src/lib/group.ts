import type { Movie } from '../types';
import { monthKey, monthLabel } from './dates';
import { alive, byNewest } from './order';

export function groupByMonth(movies: Movie[]): { key: string; label: string; items: Movie[] }[] {
  const groups = new Map<string, Movie[]>();
  for (const m of movies.filter(alive).sort(byNewest)) {
    const k = monthKey(m.watchedOn);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(m);
  }
  return [...groups].map(([key, items]) => ({ key, label: monthLabel(key), items }));
}
