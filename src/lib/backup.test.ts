import { resetDb } from '../test/resetDb';
import { addMovie, getMovie, listMovies, softDeleteMovie, updateMovie } from '../db/movies';
import { addEntry, listEntries } from '../db/diary';
import { getBlob, putBlob } from '../db/blobs';
import { exportAll, importAll } from './backup';

beforeEach(resetDb);

const asFile = async (b: Blob, name = 'backup.json') => new File([await b.text()], name, { type: 'application/json' });
const textFile = (s: string) => new File([s], 'x.json', { type: 'application/json' });

async function seed() {
  const posterId = await putBlob(new Blob([new Uint8Array([9, 8, 7])], { type: 'image/jpeg' }));
  const m = await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix', posterId });
  const gone = await addMovie({ title: 'Gone', watchedOn: '2026-12-01', venue: 'theatre', place: 'PVR' });
  await softDeleteMovie(gone.id);
  await addEntry({ date: '2026-12-14', body: 'Hello', photoIds: [], movieId: m.id });
  return { m, posterId };
}

test('export → wipe → import restores movies, entries and photo bytes', async () => {
  const { m, posterId } = await seed();
  const file = await asFile(await exportAll());
  await resetDb();
  const r = await importAll(file);
  expect(r).toEqual({ movies: 2, entries: 1 });
  expect((await listMovies()).map((x) => x.id)).toEqual([m.id]);
  expect((await listEntries())[0].body).toBe('Hello');
  const b = await getBlob(posterId);
  expect(new Uint8Array(await b!.arrayBuffer())).toEqual(new Uint8Array([9, 8, 7]));
});

test('import keeps the newer local row when the file row is older', async () => {
  const { m } = await seed();
  const file = await asFile(await exportAll());
  await new Promise((r) => setTimeout(r, 5));
  await updateMovie(m.id, { note: 'newer on this phone' });
  await importAll(file);
  expect((await getMovie(m.id))?.note).toBe('newer on this phone');
});

test('import of non-JSON rejects and changes nothing', async () => {
  await seed();
  await expect(importAll(textFile('not json at all'))).rejects.toThrow("This isn't a journal backup file");
  expect(await listMovies()).toHaveLength(1);
});

test('import of another app or a newer version rejects and changes nothing', async () => {
  await seed();
  for (const body of [
    { app: 'other', version: 1, movies: [], diary: [], blobs: [] },
    { app: 'movie-journal', version: 2, movies: [], diary: [], blobs: [] },
    { app: 'movie-journal', version: 1, movies: [{ nope: true }], diary: [], blobs: [] },
  ]) {
    await expect(importAll(textFile(JSON.stringify(body)))).rejects.toThrow(/backup/);
  }
  expect(await listMovies()).toHaveLength(1);
});

test('a truncated file rejects and changes nothing', async () => {
  await seed();
  const text = await (await exportAll()).text();
  await resetDb();
  await expect(importAll(textFile(text.slice(0, text.length / 2)))).rejects.toThrow("This isn't a journal backup file");
  expect(await listMovies()).toHaveLength(0);
});

test('rows missing required fields are rejected so they cannot break the app', async () => {
  await seed();
  const now = '2026-12-15T00:00:00.000Z';
  const bad = [
    { movies: [{ id: 'x', updatedAt: now, createdAt: now, title: 'No date', venue: 'theatre', place: 'PVR' }], diary: [] },
    { movies: [{ id: 'x', updatedAt: now, createdAt: now, title: 'T', watchedOn: '2026-12-01', venue: 'moon', place: 'PVR' }], diary: [] },
    { movies: [], diary: [{ id: 'y', updatedAt: now, createdAt: now, date: '2026-12-01', body: 'hi' }] },
  ];
  for (const b of bad) {
    await expect(importAll(textFile(JSON.stringify({ app: 'movie-journal', version: 1, exportedAt: now, blobs: [], ...b })))).rejects.toThrow('This backup file is damaged.');
  }
  expect(await listMovies()).toHaveLength(1);
});
