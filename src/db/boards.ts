import { useLiveQuery } from 'dexie-react-hooks';
import type { Board, BoardItem } from '../types';
import { newId } from '../lib/id';
import { db, now } from './db';

export type BoardItemInput = Omit<BoardItem, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

/** Same id on every device, so one year's board from a restore (or sync) merges instead of duplicating. */
export const boardId = (year: number) => `board-${year}`;

/** The live board for this year: made if missing, brought back if it was deleted. */
export async function startBoard(year: number): Promise<Board> {
  const id = boardId(year);
  const old = await db.boards.get(id);
  if (old && !old.deletedAt) return old;
  const ts = now();
  const board: Board = { id, year, createdAt: old?.createdAt ?? ts, updatedAt: ts };
  await db.boards.put(board);
  return board;
}

export function useBoards(): Board[] | undefined {
  return useLiveQuery(async () => (await db.boards.toArray()).filter((b) => !b.deletedAt).sort((a, b) => b.year - a.year));
}

export const MIN_PAGES = 2;
export const MAX_PAGES = 6;

/** Pages to show: the board's own count, but never fewer than a piece on a later page needs. */
export function pageCount(board: Board, items: BoardItem[]): number {
  const stored = Math.min(MAX_PAGES, Math.max(MIN_PAGES, board.pages ?? MIN_PAGES));
  const used = items.reduce((m, i) => (i.deletedAt ? m : Math.max(m, i.page + 1)), 0);
  return Math.min(MAX_PAGES, Math.max(stored, used));
}

/** One more blank page at the end, up to six. */
export async function addPage(id: string): Promise<Board> {
  const board = await db.boards.get(id);
  if (!board) throw new Error('Board not found');
  const n = pageCount(board, await listItems(id));
  if (n >= MAX_PAGES) return board;
  const next: Board = { ...board, pages: n + 1, updatedAt: now() };
  await db.boards.put(next);
  return next;
}

/** Remove an empty page; later pages move up one. Refuses a page with pieces on it, or going below two. */
export async function removePage(id: string, page: number): Promise<boolean> {
  return db.transaction('rw', [db.boards, db.boardItems], async () => {
    const board = await db.boards.get(id);
    if (!board) return false;
    const items = await listItems(id);
    const n = pageCount(board, items);
    if (n <= MIN_PAGES || page < 0 || page >= n || items.some((i) => i.page === page)) return false;
    const ts = now();
    for (const i of items) if (i.page > page) await db.boardItems.put({ ...i, page: i.page - 1, updatedAt: ts });
    await db.boards.put({ ...board, pages: n - 1, updatedAt: ts });
    return true;
  });
}

export async function listItems(id: string): Promise<BoardItem[]> {
  return (await db.boardItems.where('boardId').equals(id).toArray()).filter((i) => !i.deletedAt).sort((a, b) => a.z - b.z);
}

export function useBoardItems(id: string): BoardItem[] | undefined {
  return useLiveQuery(() => listItems(id), [id]);
}

export async function addItem(input: BoardItemInput): Promise<BoardItem> {
  const ts = now();
  const item: BoardItem = { ...input, id: newId(), createdAt: ts, updatedAt: ts };
  await db.boardItems.add(item);
  return item;
}

// Read and write in one transaction, so quick changes (move, then rotate) never overwrite each other.
export function updateItem(id: string, patch: Partial<BoardItemInput>): Promise<BoardItem> {
  return db.transaction('rw', db.boardItems, async () => {
    const old = await db.boardItems.get(id);
    if (!old) throw new Error('Board item not found');
    const item: BoardItem = { ...old, ...patch, updatedAt: now() };
    await db.boardItems.put(item);
    return item;
  });
}

export async function softDeleteItem(id: string): Promise<void> {
  const ts = now();
  await db.boardItems.update(id, { deletedAt: ts, updatedAt: ts });
}

export async function restoreItem(id: string): Promise<void> {
  const old = await db.boardItems.get(id);
  if (!old) return;
  const { deletedAt: _gone, ...rest } = old;
  void _gone;
  await db.boardItems.put({ ...rest, updatedAt: now() });
}

async function samePageZs(id: string): Promise<{ item: BoardItem; zs: number[] } | null> {
  const item = await db.boardItems.get(id);
  if (!item) return null;
  const zs = (await listItems(item.boardId)).filter((i) => i.page === item.page && i.id !== id).map((i) => i.z);
  return { item, zs };
}

export async function bringToFront(id: string): Promise<void> {
  const found = await samePageZs(id);
  if (!found) return;
  await updateItem(id, { z: found.zs.length ? Math.max(...found.zs) + 1 : found.item.z });
}

export async function sendToBack(id: string): Promise<void> {
  const found = await samePageZs(id);
  if (!found) return;
  await updateItem(id, { z: found.zs.length ? Math.min(...found.zs) - 1 : found.item.z });
}
