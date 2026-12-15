import type { DiaryEntry, Movie } from '../types';
import { periodStats, type PeriodStats } from './stats';
import { firstLine } from './text';

export interface Memory {
  kind: 'movie' | 'entry';
  id: string;
  date: string;
  yearsAgo: number;
  title: string;
}

/** Movies and diary entries from this calendar day in earlier years, most recent year first. */
export function onThisDay(movies: Movie[], entries: DiaryEntry[], today: string): Memory[] {
  const md = today.slice(5);
  const year = Number(today.slice(0, 4));
  const hit = (d: string) => d.slice(5) === md && Number(d.slice(0, 4)) < year;
  const out: Memory[] = [
    ...movies.filter((m) => !m.deletedAt && hit(m.watchedOn)).map((m) => ({
      kind: 'movie' as const, id: m.id, date: m.watchedOn, yearsAgo: year - Number(m.watchedOn.slice(0, 4)), title: m.title,
    })),
    ...entries.filter((e) => !e.deletedAt && hit(e.date)).map((e) => ({
      kind: 'entry' as const, id: e.id, date: e.date, yearsAgo: year - Number(e.date.slice(0, 4)), title: e.title || firstLine(e.body) || 'A diary page',
    })),
  ];
  return out.sort((a, b) => a.yearsAgo - b.yearsAgo);
}

export function monthRecap(movies: Movie[], key: string): PeriodStats {
  return periodStats(movies, key);
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}
