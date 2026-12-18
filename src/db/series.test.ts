import { resetDb } from '../test/resetDb';
import { addSeries, dropSeries, finishSeries, getSeries, listSeries, restoreSeries, softDeleteSeries, updateSeries } from './series';

beforeEach(resetDb);

const input = { title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' as const };
const tick = () => new Promise((r) => setTimeout(r, 2));

test('add then list', async () => {
  const s = await addSeries(input);
  const all = await listSeries();
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ id: s.id, title: 'Panchayat', season: 3, status: 'watching' });
});

test('finishing sets status and finish date', async () => {
  const s = await addSeries(input);
  await tick();
  const f = await finishSeries(s.id, '2026-12-15');
  expect(f).toMatchObject({ status: 'finished', finishedOn: '2026-12-15' });
  expect(f.updatedAt > s.updatedAt).toBe(true);
});

test('finishing never dates before the start', async () => {
  const s = await addSeries({ ...input, startedOn: '2026-12-20' });
  expect((await finishSeries(s.id, '2026-12-15')).finishedOn).toBe('2026-12-20');
});

test('dropping records the day she stopped', async () => {
  const s = await addSeries(input);
  expect(await dropSeries(s.id, '2026-12-15')).toMatchObject({ status: 'dropped', finishedOn: '2026-12-15' });
});

test('back to watching clears the finish date', async () => {
  const s = await addSeries(input);
  await finishSeries(s.id, '2026-12-15');
  const w = await updateSeries(s.id, { status: 'watching' });
  expect(w.finishedOn).toBeUndefined();
  expect((await getSeries(s.id))?.finishedOn).toBeUndefined();
});

test('soft delete hides, restore brings back', async () => {
  const s = await addSeries(input);
  await softDeleteSeries(s.id);
  expect(await listSeries()).toHaveLength(0);
  await restoreSeries(s.id);
  expect(await listSeries()).toHaveLength(1);
});

test('two quick updates both stick (no lost change)', async () => {
  const { addSeries: add, updateSeries: up, getSeries: get } = await import('./series');
  const s = await add({ title: 'Race', place: 'Netflix', startedOn: '2026-12-01', status: 'watching' });
  await Promise.all([up(s.id, { rating: 5 }), up(s.id, { fav: true })]);
  expect(await get(s.id)).toMatchObject({ rating: 5, fav: true });
});
