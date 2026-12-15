import { movie, series } from '../test/fixtures';
import type { DiaryEntry } from '../types';
import { greeting, monthRecap, onThisDay } from './memories';

const entry = (p: Partial<DiaryEntry> & { date: string }): DiaryEntry => ({
  id: `e-${p.date}`, body: 'Body line', photoIds: [], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', ...p,
});

test('onThisDay finds movies and entries from the same day in earlier years, newest first', () => {
  const movies = [
    movie({ watchedOn: '2025-12-15', title: 'Last Year Film' }),
    movie({ watchedOn: '2023-12-15', title: 'Old Film' }),
    movie({ watchedOn: '2026-12-15', title: 'Today Film' }),
    movie({ watchedOn: '2025-12-14', title: 'Wrong Day' }),
    movie({ watchedOn: '2024-12-15', title: 'Deleted', deletedAt: '2025-01-01T00:00:00Z' }),
  ];
  const entries = [entry({ date: '2024-12-15', title: 'Birthday dinner' }), entry({ date: '2025-11-15' })];
  const m = onThisDay(movies, entries, '2026-12-15');
  expect(m.map((x) => [x.kind, x.title, x.yearsAgo])).toEqual([
    ['movie', 'Last Year Film', 1],
    ['entry', 'Birthday dinner', 2],
    ['movie', 'Old Film', 3],
  ]);
});

test('an untitled entry uses its first line', () => {
  const m = onThisDay([], [entry({ date: '2025-03-01', body: '\nFirst real line\nsecond' })], '2026-03-01');
  expect(m[0].title).toBe('First real line');
});

test('monthRecap counts one month', () => {
  const movies = [
    movie({ watchedOn: '2026-12-01', place: 'PVR' }),
    movie({ watchedOn: '2026-12-09', place: 'PVR' }),
    movie({ watchedOn: '2026-12-10', venue: 'streaming', place: 'Netflix' }),
    movie({ watchedOn: '2026-11-30', place: 'INOX' }),
  ];
  expect(monthRecap(movies, '2026-12')).toEqual({ films: 3, inTheatres: 2, topPlace: 'PVR', topCount: 2 });
});

test('greeting follows the time of day', () => {
  expect(greeting(new Date(2026, 11, 15, 7))).toBe('Good morning');
  expect(greeting(new Date(2026, 11, 15, 14))).toBe('Good afternoon');
  expect(greeting(new Date(2026, 11, 15, 21))).toBe('Good evening');
  expect(greeting(new Date(2026, 11, 15, 2))).toBe('Good evening');
});

test('a season finished on this day last year is a memory', () => {
  const list = [
    series({ startedOn: '2025-11-01', finishedOn: '2025-12-15', status: 'finished', title: 'Panchayat', season: 3 }),
    series({ startedOn: '2025-11-01', finishedOn: '2025-12-15', status: 'dropped', title: 'Dropped One' }),
  ];
  const m = onThisDay([], [], '2026-12-15', list);
  expect(m.map((x) => [x.kind, x.title, x.yearsAgo])).toEqual([['series', 'Panchayat · Season 3', 1]]);
});
