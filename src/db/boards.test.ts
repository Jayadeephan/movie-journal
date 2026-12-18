import { resetDb } from '../test/resetDb';
import { db } from './db';
import { addItem, addPage, pageCount, removePage, bringToFront, listItems, restoreItem, sendToBack, softDeleteItem, startBoard, type BoardItemInput } from './boards';

beforeEach(resetDb);

const words = (boardId: string, z: number, page = 0, text = `w${z}`): BoardItemInput => ({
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

test('a board starts with 2 pages and can grow to 6', async () => {
  const b = await startBoard(2026);
  expect(pageCount(b, [])).toBe(2);
  let cur = b;
  for (let n = 3; n <= 6; n++) {
    cur = await addPage(b.id);
    expect(cur.pages).toBe(n);
  }
  cur = await addPage(b.id);
  expect(cur.pages).toBe(6);
});

test('only an empty page can be removed, and later pages move up one', async () => {
  const b = await startBoard(2026);
  await addPage(b.id);
  await addPage(b.id); // 4 pages
  const on1 = await addItem(words(b.id, 0, 1));
  const on3 = await addItem(words(b.id, 1, 3));
  expect(await removePage(b.id, 1)).toBe(false);
  expect(await removePage(b.id, 2)).toBe(true);
  expect((await db.boards.get(b.id))?.pages).toBe(3);
  expect((await db.boardItems.get(on1.id))?.page).toBe(1);
  expect((await db.boardItems.get(on3.id))?.page).toBe(2);
  // Never below two pages.
  expect(await removePage(b.id, 2)).toBe(false);
  await softDeleteItem(on3.id);
  expect(await removePage(b.id, 2)).toBe(true);
  expect(await removePage(b.id, 1)).toBe(false);
});

test('the page count covers any piece already on a later page', async () => {
  const b = await startBoard(2026);
  expect(pageCount(b, [{ ...words(b.id, 0, 3), id: 'x', createdAt: '', updatedAt: '' }])).toBe(4);
});

test('two quick item updates both stick (no lost change)', async () => {
  const { updateItem } = await import('./boards');
  const b = await startBoard(2026);
  const it = await addItem(words(b.id, 1));
  await Promise.all([updateItem(it.id, { x: 0.3 }), updateItem(it.id, { rotate: 12 })]);
  expect(await db.boardItems.get(it.id)).toMatchObject({ x: 0.3, rotate: 12 });
});
