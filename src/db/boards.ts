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

export async function updateItem(id: string, patch: Partial<BoardItemInput>): Promise<BoardItem> {
  const old = await db.boardItems.get(id);
  if (!old) throw new Error('Board item not found');
  const item: BoardItem = { ...old, ...patch, updatedAt: now() };
  await db.boardItems.put(item);
  return item;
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
