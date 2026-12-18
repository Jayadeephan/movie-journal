import { resetDb } from '../test/resetDb';
import { addMovie, getMovie, listMovies, restoreMovie, softDeleteMovie, updateMovie } from './movies';

beforeEach(resetDb);

const input = { title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming' as const, place: 'Netflix' };

test('add then list movie', async () => {
  const m = await addMovie(input);
  expect(m.id).toBeTruthy();
  expect(m.createdAt).toBe(m.updatedAt);
  expect(await listMovies()).toHaveLength(1);
});

test('update changes fields and advances updatedAt', async () => {
  const m = await addMovie(input);
  await new Promise((r) => setTimeout(r, 5));
  const u = await updateMovie(m.id, { note: 'Rainy Sunday' });
  expect(u.note).toBe('Rainy Sunday');
  expect(u.updatedAt > m.updatedAt).toBe(true);
  expect(u.createdAt).toBe(m.createdAt);
});

test('soft delete hides, restore brings back, updatedAt advances', async () => {
  const m = await addMovie(input);
  await softDeleteMovie(m.id);
  expect(await listMovies()).toHaveLength(0);
  const deleted = await getMovie(m.id);
  expect(deleted?.deletedAt).toBeTruthy();
  await restoreMovie(m.id);
  const back = await getMovie(m.id);
  expect(back?.deletedAt).toBeUndefined();
  expect(back!.updatedAt >= deleted!.updatedAt).toBe(true);
  expect(await listMovies()).toHaveLength(1);
});

test('same title twice is allowed (rewatch)', async () => {
  await addMovie(input);
  await addMovie({ ...input, watchedOn: '2026-12-20' });
  expect(await listMovies()).toHaveLength(2);
});

test('two quick updates both stick (no lost change)', async () => {
  const { addMovie: add, updateMovie: up, getMovie: get } = await import('./movies');
  const m = await add({ title: 'Race', watchedOn: '2026-12-01', venue: 'theatre', place: 'PVR' });
  await Promise.all([up(m.id, { rating: 4 }), up(m.id, { fav: true })]);
  expect(await get(m.id)).toMatchObject({ rating: 4, fav: true });
});
