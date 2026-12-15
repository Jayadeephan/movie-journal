import { resetDb } from '../test/resetDb';
import { addEntry, entriesForMovie, entriesForSeries, listEntries, softDeleteEntry, restoreEntry, updateEntry } from './diary';

beforeEach(resetDb);

test('add, list newest date first', async () => {
  await addEntry({ date: '2026-12-01', body: 'a', photoIds: [] });
  await addEntry({ date: '2026-12-10', body: 'b', photoIds: [] });
  expect((await listEntries()).map((e) => e.body)).toEqual(['b', 'a']);
});

test('update and soft delete / restore', async () => {
  const e = await addEntry({ date: '2026-12-01', body: 'a', photoIds: [] });
  await updateEntry(e.id, { body: 'changed' });
  expect((await listEntries())[0].body).toBe('changed');
  await softDeleteEntry(e.id);
  expect(await listEntries()).toHaveLength(0);
  await restoreEntry(e.id);
  expect(await listEntries()).toHaveLength(1);
});

test('entriesForMovie returns only non-deleted entries linked to that movie', async () => {
  const a = await addEntry({ date: '2026-12-01', body: 'a', photoIds: [], movieId: 'm1' });
  await addEntry({ date: '2026-12-02', body: 'b', photoIds: [], movieId: 'm2' });
  const c = await addEntry({ date: '2026-12-03', body: 'c', photoIds: [], movieId: 'm1' });
  await softDeleteEntry(c.id);
  expect((await entriesForMovie('m1')).map((e) => e.id)).toEqual([a.id]);
});

test('entriesForSeries returns only non-deleted entries linked to that series', async () => {
  const a = await addEntry({ date: '2026-12-01', body: 'a', photoIds: [], seriesId: 's1' });
  await addEntry({ date: '2026-12-02', body: 'b', photoIds: [], seriesId: 's2' });
  const c = await addEntry({ date: '2026-12-03', body: 'c', photoIds: [], seriesId: 's1' });
  await softDeleteEntry(c.id);
  expect((await entriesForSeries('s1')).map((e) => e.id)).toEqual([a.id]);
});
