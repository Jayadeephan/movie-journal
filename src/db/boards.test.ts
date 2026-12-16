import { resetDb } from '../test/resetDb';
import { db } from './db';
import { addItem, bringToFront, listItems, restoreItem, sendToBack, softDeleteItem, startBoard, type BoardItemInput } from './boards';

beforeEach(resetDb);

const words = (boardId: string, z: number, page: 0 | 1 = 0, text = `w${z}`): BoardItemInput => ({
  boardId, page, kind: 'words', x: 300, y: 400, scale: 1, rotate: 0, z, text, style: 'strip',
});

test('startBoard makes board-<year> once', async () => {
  const a = await startBoard(2026);
  const b = await startBoard(2026);
  expect(a.id).toBe('board-2026');
  expect(b.id).toBe('board-2026');
  expect(a.year).toBe(2026);
  expect(await db.boards.count()).toBe(1);
});

test('items come back in layer order and deleted ones are hidden', async () => {
  const { id } = await startBoard(2026);
  const two = await addItem(words(id, 2));
  await addItem(words(id, 0));
  await addItem(words(id, 1));
  expect((await listItems(id)).map((i) => i.z)).toEqual([0, 1, 2]);
  await softDeleteItem(two.id);
  expect((await listItems(id)).map((i) => i.z)).toEqual([0, 1]);
  await restoreItem(two.id);
  expect((await listItems(id)).map((i) => i.z)).toEqual([0, 1, 2]);
});

test('bring to front and send to back only look at the same page', async () => {
  const { id } = await startBoard(2026);
  const a = await addItem(words(id, 0));
  await addItem(words(id, 1));
  await addItem(words(id, 9, 1));
  await addItem(words(id, -9, 1));
  await bringToFront(a.id);
  expect((await db.boardItems.get(a.id))?.z).toBe(2);
  await sendToBack(a.id);
  expect((await db.boardItems.get(a.id))?.z).toBe(0);
});
