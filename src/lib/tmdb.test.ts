import { downloadPoster, hasTmdb, searchMovies, searchSeries } from './tmdb';

function mockFetch(body: unknown, ok = true) {
  const f = vi.fn().mockResolvedValue({ ok, status: ok ? 200 : 500, json: async () => body, blob: async () => new Blob(['x'], { type: 'image/jpeg' }) });
  vi.stubGlobal('fetch', f);
  return f;
}

beforeEach(() => {
  vi.stubEnv('VITE_TMDB_TOKEN', 'test-token');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test('maps results, takes year from release_date, max 8', async () => {
  const results = Array.from({ length: 10 }, (_, i) => ({ id: i, title: `T${i}`, release_date: '2024-03-01', poster_path: '/a.jpg' }));
  results[1] = { id: 1, title: 'No date', release_date: '', poster_path: null as unknown as string };
  mockFetch({ results });
  const r = await searchMovies('x y');
  expect(r).toHaveLength(8);
  expect(r[0]).toEqual({ tmdbId: 0, title: 'T0', year: 2024, posterPath: '/a.jpg' });
  expect(r[1]).toEqual({ tmdbId: 1, title: 'No date', year: undefined, posterPath: undefined });
});

test('query under 2 chars returns [] without calling fetch', async () => {
  const f = mockFetch({ results: [] });
  expect(await searchMovies(' a ')).toEqual([]);
  expect(f).not.toHaveBeenCalled();
});

test('only the title is sent, with the bearer token', async () => {
  const f = mockFetch({ results: [] });
  await searchMovies('Kaadhal Express');
  const [url, init] = f.mock.calls[0];
  expect(url).toBe('https://api.themoviedb.org/3/search/movie?query=Kaadhal%20Express&include_adult=false');
  expect(init.headers.Authorization).toBe('Bearer test-token');
});

test('non-OK response rejects with an Error', async () => {
  mockFetch({}, false);
  await expect(searchMovies('abc')).rejects.toThrow(Error);
});

test('no token → hasTmdb() false and searchMovies resolves [] without fetch', async () => {
  vi.stubEnv('VITE_TMDB_TOKEN', '');
  const f = mockFetch({ results: [] });
  expect(hasTmdb()).toBe(false);
  expect(await searchMovies('abc')).toEqual([]);
  expect(f).not.toHaveBeenCalled();
});

test('downloadPoster fetches the w342 image', async () => {
  const f = mockFetch({});
  const b = await downloadPoster('/a.jpg');
  expect(f.mock.calls[0][0]).toBe('https://image.tmdb.org/t/p/w342/a.jpg');
  expect(b.type).toBe('image/jpeg');
});

test('searchSeries maps name and first_air_date', async () => {
  const f = mockFetch({ results: [{ id: 5, name: 'Panchayat', first_air_date: '2020-04-03', poster_path: '/p.jpg' }] });
  expect(await searchSeries('Panchayat')).toEqual([{ tmdbId: 5, title: 'Panchayat', year: 2020, posterPath: '/p.jpg' }]);
  expect(String(f.mock.calls[0][0])).toContain('/search/tv?query=Panchayat');
});
