import { resetDb } from '../test/resetDb';
import { addMovie, getMovie, listMovies, softDeleteMovie, updateMovie } from '../db/movies';
import { addEntry, listEntries } from '../db/diary';
import { getBlob, putBlob } from '../db/blobs';
import { addSeries, getSeries, listSeries } from '../db/series';
import { addItem, listItems, startBoard, addPage } from '../db/boards';
import { db } from '../db/db';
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
  expect(r).toEqual({ movies: 2, entries: 1, series: 0, boardItems: 0 });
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
    { app: 'movie-journal', version: 4, movies: [], diary: [], blobs: [] },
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

test('export → wipe → import restores series too', async () => {
  const s = await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-06-02', finishedOn: '2026-06-20', status: 'finished', note: 'Loved it' });
  const file = await asFile(await exportAll());
  await resetDb();
  const r = await importAll(file);
  expect(r.series).toBe(1);
  expect(await getSeries(s.id)).toEqual(s);
});

test('a version 1 backup still restores and keeps series on the device', async () => {
  const kept = await addSeries({ title: 'Kept', place: 'Netflix', startedOn: '2026-12-01', status: 'watching' });
  const now = '2026-12-15T00:00:00.000Z';
  const v1 = { app: 'movie-journal', version: 1, exportedAt: now, movies: [{ id: 'old', title: 'Old Film', watchedOn: '2025-01-01', venue: 'theatre', place: 'PVR', createdAt: now, updatedAt: now }], diary: [], blobs: [] };
  await importAll(textFile(JSON.stringify(v1)));
  expect(await getMovie('old')).toBeTruthy();
  expect(await getSeries(kept.id)).toEqual(kept);
});

test('a damaged series row is rejected', async () => {
  await seed();
  const now = '2026-12-15T00:00:00.000Z';
  const body = { app: 'movie-journal', version: 2, exportedAt: now, movies: [], diary: [], blobs: [], series: [{ id: 'z', updatedAt: now, createdAt: now, title: 'No start', place: 'Netflix', status: 'watching' }] };
  await expect(importAll(textFile(JSON.stringify(body)))).rejects.toThrow('This backup file is damaged.');
  expect(await listSeries()).toHaveLength(0);
  expect(await listMovies()).toHaveLength(1);
});

test('version 3 round-trips boards and items', async () => {
  const board = await startBoard(2026);
  const item = await addItem({ boardId: board.id, page: 1, kind: 'words', x: 120, y: 80, scale: 1.4, rotate: -3, z: 0, text: 'abundance', style: 'card', tone: 'sage' });
  const file = await asFile(await exportAll());
  await resetDb();
  const r = await importAll(file);
  expect(r.boardItems).toBe(1);
  expect(await db.boards.get('board-2026')).toEqual(board);
  expect(await db.boardItems.get(item.id)).toEqual(item);
});

test('version 2 files without boards still restore', async () => {
  const now = '2026-12-15T00:00:00.000Z';
  const v2 = { app: 'movie-journal', version: 2, exportedAt: now, movies: [], diary: [], series: [], blobs: [] };
  const r = await importAll(textFile(JSON.stringify(v2)));
  expect(r.boardItems).toBe(0);
});

test('a 2026 file merges into a 2026 board started on this device', async () => {
  await startBoard(2026);
  const later = '2099-01-01T00:00:00.000Z';
  const item = (id: string) => ({ id, boardId: 'board-2026', page: 0, kind: 'words', x: 300, y: 400, scale: 1, rotate: 0, z: 0, text: id, style: 'strip', createdAt: later, updatedAt: later });
  const v3 = {
    app: 'movie-journal', version: 3, exportedAt: later, movies: [], diary: [], series: [], blobs: [],
    boards: [{ id: 'board-2026', year: 2026, createdAt: later, updatedAt: later }],
    boardItems: [item('a'), item('b')],
  };
  await importAll(textFile(JSON.stringify(v3)));
  expect(await db.boards.count()).toBe(1);
  expect(await listItems('board-2026')).toHaveLength(2);
});

test('a damaged board item is refused', async () => {
  const now = '2026-12-15T00:00:00.000Z';
  const v3 = {
    app: 'movie-journal', version: 3, exportedAt: now, movies: [], diary: [], series: [], blobs: [],
    boards: [{ id: 'board-2026', year: 2026, createdAt: now, updatedAt: now }],
    boardItems: [{ id: 'x', boardId: 'board-2026', page: 6, kind: 'words', x: 1, y: 1, scale: 1, rotate: 0, z: 0, text: 'hi', style: 'strip', createdAt: now, updatedAt: now }],
  };
  await expect(importAll(textFile(JSON.stringify(v3)))).rejects.toThrow('This backup file is damaged.');
  expect(await db.boards.count()).toBe(0);
});

test('stickers and photo frames round-trip; unknown stickers are refused', async () => {
  const board = await startBoard(2026);
  const s = await addItem({ boardId: board.id, page: 0, kind: 'sticker', x: 10, y: 10, scale: 1, rotate: 5, z: 0, sticker: 'heart' });
  const p = await addItem({ boardId: board.id, page: 0, kind: 'picture', x: 10, y: 10, scale: 1, rotate: 0, z: 1, blobId: 'b1', aspect: 1, frame: 'polaroid' });
  const file = await asFile(await exportAll());
  await resetDb();
  await importAll(file);
  expect(await db.boardItems.get(s.id)).toEqual(s);
  expect(await db.boardItems.get(p.id)).toEqual(p);

  await resetDb();
  const now = '2026-12-15T00:00:00.000Z';
  const bad = (extra: object) => ({
    app: 'movie-journal', version: 3, exportedAt: now, movies: [], diary: [], series: [], blobs: [],
    boards: [{ id: 'board-2026', year: 2026, createdAt: now, updatedAt: now }],
    boardItems: [{ id: 'x', boardId: 'board-2026', page: 0, x: 1, y: 1, scale: 1, rotate: 0, z: 0, createdAt: now, updatedAt: now, ...extra }],
  });
  await expect(importAll(textFile(JSON.stringify(bad({ kind: 'sticker', sticker: 'dragon' }))))).rejects.toThrow('This backup file is damaged.');
  await expect(importAll(textFile(JSON.stringify(bad({ kind: 'picture', blobId: 'b', frame: 'gold' }))))).rejects.toThrow('This backup file is damaged.');
});

test('extra vision board pages round-trip; impossible page numbers are refused', async () => {
  const board = await addPage((await startBoard(2026)).id);
  const w = await addItem({ boardId: board.id, page: 2, kind: 'words', x: 10, y: 10, scale: 1, rotate: 0, z: 0, text: 'p3', style: 'strip' });
  const file = await asFile(await exportAll());
  await resetDb();
  await importAll(file);
  expect((await db.boards.get(board.id))?.pages).toBe(3);
  expect(await db.boardItems.get(w.id)).toEqual(w);

  await resetDb();
  const now = '2026-12-15T00:00:00.000Z';
  const file2 = (pages: unknown, page: unknown) => textFile(JSON.stringify({
    app: 'movie-journal', version: 3, exportedAt: now, movies: [], diary: [], series: [], blobs: [],
    boards: [{ id: 'board-2026', year: 2026, pages, createdAt: now, updatedAt: now }],
    boardItems: [{ id: 'x', boardId: 'board-2026', page, kind: 'words', x: 1, y: 1, scale: 1, rotate: 0, z: 0, text: 'hi', style: 'strip', createdAt: now, updatedAt: now }],
  }));
  await expect(importAll(file2(7, 0))).rejects.toThrow('This backup file is damaged.');
  await expect(importAll(file2(6, 1.5))).rejects.toThrow('This backup file is damaged.');
  await importAll(file2(6, 5));
  expect((await db.boards.get('board-2026'))?.pages).toBe(6);
});
