import Dexie from 'dexie';
import { db } from './db';
import { addItem, listItems, startBoard } from './boards';

test('a version 2 journal upgrades to boards without losing anything', async () => {
  db.close();
  await Dexie.delete('movie-journal');
  const old = new Dexie('movie-journal');
  old.version(1).stores({ movies: 'id, watchedOn, updatedAt', diary: 'id, date, movieId, updatedAt', blobs: 'id' });
  old.version(2).stores({ series: 'id, status, startedOn, finishedOn, updatedAt', diary: 'id, date, movieId, seriesId, updatedAt' });
  await old.open();
  await old.table('movies').add({ id: 'm1', title: 'Salt Road', watchedOn: '2026-01-02', updatedAt: 'x' });
  old.close();
  await db.open();
  expect(await db.movies.get('m1')).toMatchObject({ title: 'Salt Road' });
  const b = await startBoard(2026);
  await addItem({ boardId: b.id, page: 0, kind: 'words', x: 1, y: 1, scale: 1, rotate: 0, z: 0, text: 'hi', style: 'hand' });
  expect(await listItems(b.id)).toHaveLength(1);
});
