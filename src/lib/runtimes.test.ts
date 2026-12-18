import { resetDb } from '../test/resetDb';
import { addMovie, getMovie } from '../db/movies';
import { fillRuntimes, watchHours } from './runtimes';
import { movie } from '../test/fixtures';
import { movieRuntime } from './tmdb';

vi.mock('./tmdb', () => ({ hasTmdb: () => true, movieRuntime: vi.fn() }));

beforeEach(async () => {
  await resetDb();
  vi.mocked(movieRuntime).mockReset();
});

test('fills in missing film lengths from TMDB, once each', async () => {
  vi.mocked(movieRuntime).mockResolvedValue(121);
  const a = await addMovie({ title: 'A', watchedOn: '2026-01-01', venue: 'theatre', place: 'PVR', tmdbId: 1 });
  const b = await addMovie({ title: 'B', watchedOn: '2026-01-02', venue: 'theatre', place: 'PVR', tmdbId: 2, runtime: 90 });
  const c = await addMovie({ title: 'C', watchedOn: '2026-01-03', venue: 'theatre', place: 'PVR' });
  await fillRuntimes();
  expect((await getMovie(a.id))!.runtime).toBe(121);
  expect((await getMovie(b.id))!.runtime).toBe(90);
  expect((await getMovie(c.id))!.runtime).toBeUndefined();
  expect(movieRuntime).toHaveBeenCalledTimes(1);
});

test('stops quietly when offline', async () => {
  vi.mocked(movieRuntime).mockRejectedValue(new Error('offline'));
  await addMovie({ title: 'A', watchedOn: '2026-01-01', venue: 'theatre', place: 'PVR', tmdbId: 1 });
  await addMovie({ title: 'B', watchedOn: '2026-01-02', venue: 'theatre', place: 'PVR', tmdbId: 2 });
  await expect(fillRuntimes()).resolves.toBeUndefined();
  expect(movieRuntime).toHaveBeenCalledTimes(1);
});

test('watchHours rounds to whole hours', () => {
  expect(watchHours([movie({ watchedOn: '2026-01-01', runtime: 100 }), movie({ watchedOn: '2026-01-02', runtime: 110 })])).toBe(4);
  expect(watchHours([movie({ watchedOn: '2026-01-01' })])).toBe(0);
});
