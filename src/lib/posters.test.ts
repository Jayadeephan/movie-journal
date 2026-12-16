import { resetDb } from '../test/resetDb';
import { movie, series } from '../test/fixtures';
import { addMovie, getMovie } from '../db/movies';
import { addSeries, getSeries } from '../db/series';
import { downloadPoster } from './tmdb';
import { posterQueue, savePoster } from './posters';

vi.mock('./tmdb', () => ({
  downloadPoster: vi.fn(async () => new Blob(['p'], { type: 'image/jpeg' })),
}));

beforeEach(async () => {
  await resetDb();
  vi.mocked(downloadPoster).mockReset().mockResolvedValue(new Blob(['p'], { type: 'image/jpeg' }));
});

test('queue lists entries without posters, newest first', () => {
  const m14 = movie({ watchedOn: '2026-12-14', title: 'Trap' });
  const withPoster = movie({ watchedOn: '2026-12-12', posterId: 'b1' });
  const gone = movie({ watchedOn: '2026-12-15', deletedAt: '2026-12-15T00:00:00Z' });
  const fin = series({ startedOn: '2026-12-01', finishedOn: '2026-12-13', status: 'finished', title: 'Show', season: 2 });
  const watching = series({ startedOn: '2026-12-15', title: 'Now' });
  const q = posterQueue([m14, withPoster, gone], [fin, watching]);
  expect(q.map((i) => i.id)).toEqual([watching.id, m14.id, fin.id]);
  expect(q[2]).toMatchObject({ kind: 'series', label: 'Show · Season 2', date: '2026-12-13', place: 'Netflix' });
  expect(q[1]).toMatchObject({ kind: 'movie', label: 'Trap', title: 'Trap', date: '2026-12-14' });
});

test('the same title twice is two items', () => {
  const q = posterQueue(
    [movie({ watchedOn: '2026-01-31', title: 'Dhurandhar', venue: 'streaming' }), movie({ watchedOn: '2026-03-25', title: 'Dhurandhar' })],
    [],
  );
  expect(q).toHaveLength(2);
});

test('savePoster stores poster, tmdb id and year, not the title', async () => {
  const m = await addMovie({ title: 'Kaadhal', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX' });
  const [item] = posterQueue([m], []);
  await savePoster(item, { tmdbId: 7, title: 'Kaadhal Express', year: 2024, posterPath: '/p.jpg' });
  const saved = await getMovie(m.id);
  expect(saved).toMatchObject({ title: 'Kaadhal', tmdbId: 7, year: 2024 });
  expect(saved?.posterId).toBeTruthy();
  expect(downloadPoster).toHaveBeenCalledWith('/p.jpg');

  const s = await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  const [sItem] = posterQueue([], [s]);
  await savePoster(sItem, { tmdbId: 5, title: 'Panchayat', year: 2020, posterPath: '/s.jpg' });
  expect(await getSeries(s.id)).toMatchObject({ title: 'Panchayat', tmdbId: 5, year: 2020 });
  expect((await getSeries(s.id))?.posterId).toBeTruthy();
});

test('a failed download saves nothing', async () => {
  vi.mocked(downloadPoster).mockRejectedValue(new Error('offline'));
  const m = await addMovie({ title: 'Trap', watchedOn: '2026-12-14', venue: 'streaming', place: 'Netflix' });
  const [item] = posterQueue([m], []);
  await expect(savePoster(item, { tmdbId: 1, title: 'Trap', year: 2024, posterPath: '/t.jpg' })).rejects.toThrow();
  expect((await getMovie(m.id))?.posterId).toBeUndefined();
});
