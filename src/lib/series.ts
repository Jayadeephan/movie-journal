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

/** "3 seasons · mostly Netflix". Dropped seasons don't count. */
export function seriesRecapLine(items: Series[]): string {
  const done = items.filter((s) => s.status === 'finished');
  const counts = new Map<string, { name: string; n: number }>();
  for (const s of done) {
    const name = s.place.trim();
    if (!name) continue;
    const c = counts.get(name.toLowerCase());
    if (c) c.n += 1;
    else counts.set(name.toLowerCase(), { name, n: 1 });
  }
  const top = [...counts.values()].sort((a, b) => b.n - a.n)[0];
  const head = done.length === 1 ? '1 season' : `${done.length} seasons`;
  return top && top.n >= 2 ? `${head} · mostly ${top.name}` : head;
}
