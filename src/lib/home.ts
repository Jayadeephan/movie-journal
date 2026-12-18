import type { BoardItem, DiaryEntry, Movie, Series, Mood } from '../types';
import { alive, byNewest } from './order';
import { periodStats } from './stats';

/** Her board's words, tidied (line breaks become spaces), blanks dropped, in a fixed order. */
export function boardWords(items: BoardItem[]): string[] {
  return items
    .filter((i) => !i.deletedAt && i.kind === 'words')
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((i) => (i.text ?? '').replace(/\s+/g, ' ').trim())
    // Only pieces with a letter in them: a lone number like a lucky 888 reads oddly on its own.
    .filter((t) => /\p{L}/u.test(t));
}

/** FNV-1a, 32-bit: a small stable hash so a seed always lands on the same words. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The same words all day (seed = the date), a different pick on most other days. */
export function pickWords(words: string[], seed: string): string | null {
  return words.length ? words[hash(seed) % words.length] : null;
}

export type DayKind = 'movie' | 'series' | 'diary';
export interface DayItem { kind: DayKind; id: string; title: string; posterId?: string; place?: string }
export interface DayStory { kind: DayKind; items: DayItem[]; mood?: Mood }

const RANK: Record<DayKind, number> = { movie: 0, series: 1, diary: 2 };

/** Every day of the year with something in it, keyed YYYY-MM-DD. */
export function yearDays(year: number, movies: Movie[], series: Series[], entries: DiaryEntry[]): Map<string, DayStory> {
  const prefix = `${year}-`;
  const days = new Map<string, DayItem[]>();
  const add = (day: string | undefined, it: DayItem) => {
    if (!day?.startsWith(prefix)) return;
    const list = days.get(day) ?? [];
    if (!list.some((x) => x.kind === it.kind && x.id === it.id)) list.push(it);
    days.set(day, list);
  };
  for (const m of movies) if (alive(m)) add(m.watchedOn, { kind: 'movie', id: m.id, title: m.title, posterId: m.posterId, place: m.place });
  for (const s of series) {
    if (s.deletedAt) continue;
    const it: DayItem = { kind: 'series', id: s.id, title: s.title, posterId: s.posterId, place: s.place };
    add(s.startedOn, it);
    add(s.finishedOn, it);
  }
  for (const e of entries) if (!e.deletedAt) add(e.date, { kind: 'diary', id: e.id, title: e.title?.trim() || 'Diary entry' });

  // That day's mood: from its most recently written diary entry that has one.
  const moods = new Map<string, { mood: Mood; at: string }>();
  for (const e of entries) {
    if (e.deletedAt || !e.mood) continue;
    const old = moods.get(e.date);
    if (!old || e.updatedAt > old.at) moods.set(e.date, { mood: e.mood, at: e.updatedAt });
  }
  const out = new Map<string, DayStory>();
  for (const [day, items] of days) {
    items.sort((a, b) => RANK[a.kind] - RANK[b.kind]);
    out.set(day, { kind: items[0].kind, items, ...(moods.has(day) ? { mood: moods.get(day)!.mood } : {}) });
  }
  return out;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The twelve months of a year, each with its days as YYYY-MM-DD. */
export function monthsOf(year: number): { key: string; label: string; days: string[] }[] {
  return Array.from({ length: 12 }, (_, m) => {
    const count = new Date(year, m + 1, 0).getDate();
    const key = `${year}-${pad(m + 1)}`;
    return {
      key,
      label: new Date(year, m, 1).toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3),
      days: Array.from({ length: count }, (_, d) => `${key}-${pad(d + 1)}`),
    };
  });
}

/** Which year to offer as Wrapped: December → this year, January → the year just ended. */
export function wrappedYear(today: string): number | null {
  const year = Number(today.slice(0, 4));
  const month = today.slice(5, 7);
  if (month === '12') return year;
  if (month === '01') return year - 1;
  return null;
}

export interface WrappedFacts {
  year: number;
  films: number;
  inTheatres: number;
  streaming: number;
  busiest: { month: string; films: number } | null;
  topPlace: string | null;
  topCount: number;
  shows: number;
  first: Movie | null;
  latest: Movie | null;
  /** Sum of known film lengths. */
  minutes: number;
  /** True when every film that year has a length. */
  allTimed: boolean;
  /** Hearted films (else 4½ stars and up), best first, at most three. */
  favourites: Movie[];
  /** The film she went back to most: watched twice or more, or marked as a rewatch. */
  comfort: { movie: Movie; times: number } | null;
}

/** Best first: higher rating, then more recent (the list comes newest first and sort is stable). */
function favouritesOf(list: Movie[]): Movie[] {
  const hearted = list.filter((m) => m.fav);
  const pool = hearted.length ? hearted : list.filter((m) => (m.rating ?? 0) >= 4.5);
  return [...pool].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, 3);
}

function comfortOf(list: Movie[]): WrappedFacts['comfort'] {
  const key = (m: Movie) => (m.tmdbId ? `t${m.tmdbId}` : `n${m.title.trim().toLowerCase()}`);
  const groups = new Map<string, Movie[]>();
  for (const m of list) groups.set(key(m), [...(groups.get(key(m)) ?? []), m]);
  let best: WrappedFacts['comfort'] = null;
  for (const g of groups.values()) {
    if (g.length >= 2 && (!best || g.length > best.times)) best = { movie: g[0], times: g.length };
  }
  if (best) return best;
  const again = list.find((m) => m.rewatch);
  return again ? { movie: again, times: 1 } : null;
}

export function wrappedFacts(year: number, movies: Movie[], series: Series[]): WrappedFacts {
  const prefix = `${year}-`;
  const list = movies.filter((m) => alive(m) && m.watchedOn.startsWith(prefix)).sort(byNewest);
  const stats = periodStats(movies, prefix);

  const perMonth = new Map<string, number>();
  for (const m of list) perMonth.set(m.watchedOn.slice(0, 7), (perMonth.get(m.watchedOn.slice(0, 7)) ?? 0) + 1);
  let busiest: WrappedFacts['busiest'] = null;
  for (const [month, films] of [...perMonth].sort(([a], [b]) => a.localeCompare(b))) {
    if (!busiest || films > busiest.films) busiest = { month, films };
  }

  const shows = new Set(
    series
      .filter((s) => !s.deletedAt && s.status === 'finished' && s.finishedOn?.startsWith(prefix))
      .map((s) => s.title.trim().toLowerCase()),
  ).size;

  return {
    year,
    films: list.length,
    inTheatres: stats.inTheatres,
    streaming: list.length - stats.inTheatres,
    busiest,
    topPlace: stats.topPlace,
    topCount: stats.topCount,
    shows,
    first: list.at(-1) ?? null,
    latest: list[0] ?? null,
    minutes: list.reduce((sum, m) => sum + (m.runtime ?? 0), 0),
    allTimed: list.length > 0 && list.every((m) => !!m.runtime),
    favourites: favouritesOf(list),
    comfort: comfortOf(list),
  };
}
