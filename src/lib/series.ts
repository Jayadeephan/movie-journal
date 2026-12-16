import type { Series } from '../types';
import { monthKey } from './dates';

const alive = (s: Series) => !s.deletedAt;

export function watchingNow(series: Series[]): Series[] {
  return series.filter((s) => alive(s) && s.status === 'watching').sort((a, b) => b.startedOn.localeCompare(a.startedOn));
}

/** Finished and dropped seasons, by the month she finished (or stopped), newest first. */
export function finishedByMonth(series: Series[]): { key: string; items: Series[] }[] {
  const done = series
    .filter((s) => alive(s) && s.status !== 'watching' && s.finishedOn)
    .sort((a, b) => b.finishedOn!.localeCompare(a.finishedOn!));
  const groups = new Map<string, Series[]>();
  for (const s of done) {
    const k = monthKey(s.finishedOn!);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(s);
  }
  return [...groups].map(([key, items]) => ({ key, items }));
}

export function seasonLabel(s: Series): string {
  return s.season ? `Season ${s.season}` : '';
}

/**
 * "3 shows · mostly Netflix". Two seasons of the same show count as one show.
 * Dropped seasons don't count.
 */
export function seriesRecapLine(items: Series[]): string {
  const done = items.filter((s) => s.status === 'finished');
  const key = (t: string) => t.trim().toLowerCase();
  const shows = new Set(done.map((s) => key(s.title)));
  const byPlace = new Map<string, { name: string; shows: Set<string> }>();
  for (const s of done) {
    const name = s.place.trim();
    if (!name) continue;
    const c = byPlace.get(name.toLowerCase()) ?? { name, shows: new Set<string>() };
    c.shows.add(key(s.title));
    byPlace.set(name.toLowerCase(), c);
  }
  const top = [...byPlace.values()].sort((a, b) => b.shows.size - a.shows.size)[0];
  const head = shows.size === 1 ? '1 show' : `${shows.size} shows`;
  return top && top.shows.size >= 2 ? `${head} · mostly ${top.name}` : head;
}
