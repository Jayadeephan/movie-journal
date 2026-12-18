import { resetDb } from '../test/resetDb';
import { movie, series } from '../test/fixtures';
import { db } from '../db/db';
import { localRows, mergeRows, parseJournal, APP } from './merge';
import type { DiaryEntry, WatchItem } from '../types';

beforeEach(resetDb);

const file = (p: Record<string, unknown>) => ({ app: APP, version: 3, exportedAt: '2026-12-18T00:00:00.000Z', movies: [], diary: [], blobs: [], ...p });
const entry = (p: Partial<DiaryEntry> = {}): DiaryEntry => ({ id: 'd1', date: '2026-12-01', body: 'x', photoIds: [], createdAt: 't', updatedAt: 't', ...p });
const wish = (p: Partial<WatchItem> = {}): WatchItem => ({ id: 'w1', title: 'Someday', createdAt: 't', updatedAt: 't', ...p });

test('new movie, show and diary fields load from a file', () => {
  const f = parseJournal(file({
    movies: [movie({ watchedOn: '2026-12-01', rating: 4.5, fav: true, rewatch: true, runtime: 128 })],
    series: [series({ startedOn: '2026-12-01', rating: 3, fav: false })],
    diary: [entry({ mood: 'good' })],
  }));
  expect(f.movies[0]).toMatchObject({ rating: 4.5, fav: true, rewatch: true, runtime: 128 });
  expect(f.diary[0].mood).toBe('good');
});

test.each([
  ['rating above 5', { movies: [movie({ watchedOn: '2026-12-01', rating: 7 })] }],
  ['rating not in halves', { movies: [movie({ watchedOn: '2026-12-01', rating: 4.3 })] }],
  ['runtime not a whole number', { movies: [movie({ watchedOn: '2026-12-01', runtime: -3 })] }],
  ['fav not true/false', { series: [series({ startedOn: '2026-12-01', fav: 'yes' as unknown as boolean })] }],
  ['unknown mood', { diary: [entry({ mood: 'angry' as DiaryEntry['mood'] })] }],
  ['a watchlist item without a title', { watchlist: [{ ...wish(), title: 5 }] }],
])('a file with %s is refused as damaged', (_name, p) => {
  expect(() => parseJournal(file(p))).toThrow('This backup file is damaged.');
});

test('a file without a watchlist still loads, with an empty one', () => {
  expect(parseJournal(file({})).watchlist).toEqual([]);
});

test('the watchlist merges and travels with the other rows', async () => {
  await mergeRows({ movies: [], diary: [], series: [], boards: [], boardItems: [], watchlist: [wish()] });
  expect(await db.watchlist.get('w1')).toMatchObject({ title: 'Someday' });
  expect((await localRows()).watchlist).toHaveLength(1);
});
