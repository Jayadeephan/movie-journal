import { resetDb } from '../test/resetDb';
import { movie, series } from '../test/fixtures';
import { db } from '../db/db';
import { fingerprint, localRows, mergeRows, type JournalRows } from './merge';

beforeEach(resetDb);

const rows = (p: Partial<JournalRows>): JournalRows => ({ movies: [], diary: [], series: [], boards: [], boardItems: [], watchlist: [], ...p });

test('mergeRows keeps the newer row', async () => {
  const mine = movie({ watchedOn: '2026-01-01', title: 'Mine newer', updatedAt: '2026-05-01T00:00:00.000Z' });
  const theirs = movie({ watchedOn: '2026-01-02', title: 'Old here', updatedAt: '2026-01-01T00:00:00.000Z' });
  await db.movies.bulkAdd([mine, theirs]);
  const r = await mergeRows(rows({
    movies: [
      { ...mine, title: 'Stale copy', updatedAt: '2026-02-01T00:00:00.000Z' },
      { ...theirs, title: 'Newer there', updatedAt: '2026-03-01T00:00:00.000Z' },
      movie({ watchedOn: '2026-01-03', title: 'Brand new' }),
    ],
    series: [series({ startedOn: '2026-01-01' })],
  }));
  expect(r).toEqual({ movies: 2, entries: 0, series: 1, boardItems: 0 });
  expect((await db.movies.get(mine.id))!.title).toBe('Mine newer');
  expect((await db.movies.get(theirs.id))!.title).toBe('Newer there');
  expect(await db.movies.count()).toBe(3);
});

test('fingerprint ignores order', () => {
  const a = movie({ watchedOn: '2026-01-01' });
  const b = movie({ watchedOn: '2026-01-02' });
  expect(fingerprint(rows({ movies: [a, b] }))).toBe(fingerprint(rows({ movies: [b, a] })));
});

test("fingerprint changes when a row's updatedAt changes", async () => {
  const a = movie({ watchedOn: '2026-01-01' });
  await db.movies.add(a);
  const before = fingerprint(await localRows());
  await db.movies.put({ ...a, updatedAt: '2027-01-01T00:00:00.000Z' });
  expect(fingerprint(await localRows())).not.toBe(before);
});
