import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { ToastProvider } from '../components/toast';
import { db } from '../db/db';
import * as boards from '../db/boards';
import { addItem, listItems, startBoard } from '../db/boards';
import * as image from '../lib/image';
import VisionScreen from './VisionScreen';

vi.mock('../lib/image', async (orig) => ({
  ...(await orig<typeof import('../lib/image')>()),
  compressImage: vi.fn(async () => new Blob(['img'], { type: 'image/jpeg' })),
  imageSize: vi.fn(async () => ({ w: 300, h: 450 })),
}));
vi.mock('../db/boards', async (orig) => {
  const real = await orig<typeof import('../db/boards')>();
  return { ...real, updateItem: vi.fn(real.updateItem) };
});

const B = 'board-2026';

beforeEach(async () => {
  await resetDb();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T10:00:00Z'));
  vi.mocked(boards.updateItem).mockClear();
  await startBoard(2026);
});
afterEach(() => vi.useRealTimers());

const ui = () => render(<ToastProvider><MemoryRouter><VisionScreen /></MemoryRouter></ToastProvider>);

const word = (text: string, extra: Partial<Parameters<typeof addItem>[0]> = {}) =>
  addItem({ boardId: B, page: 0, kind: 'words', x: 300, y: 400, scale: 1, rotate: 0, z: 0, text, style: 'strip', ...extra });

async function edit() {
  const u = userEvent.setup();
  ui();
  await u.click(await screen.findByRole('button', { name: 'Edit' }));
  return u;
}

test('adds words in the chosen style', async () => {
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Add words' }));
  const sheet = screen.getByRole('dialog', { name: 'Words' });
  await u.type(within(sheet).getByLabelText('Your words'), 'abundance');
  await u.click(within(sheet).getByRole('radio', { name: 'Paper strip' }));
  await u.click(within(sheet).getByRole('button', { name: 'Add' }));
  const page1 = screen.getByRole('region', { name: 'Page 1' });
  const sticker = await within(page1).findByText('abundance');
  expect(sticker).toHaveClass('sticker', 'strip');
  const [saved] = await listItems(B);
  expect(saved).toMatchObject({ kind: 'words', text: 'abundance', style: 'strip', page: 0, scale: 1 });
  await u.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('button', { name: 'Add words' })).not.toBeInTheDocument();
});

test('Add waits for words and stops at 200 characters', async () => {
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Add words' }));
  const sheet = screen.getByRole('dialog', { name: 'Words' });
  expect(within(sheet).getByRole('button', { name: 'Add' })).toBeDisabled();
  await u.type(within(sheet).getByLabelText('Your words'), '   ');
  expect(within(sheet).getByRole('button', { name: 'Add' })).toBeDisabled();
  await u.clear(within(sheet).getByLabelText('Your words'));
  await u.type(within(sheet).getByLabelText('Your words'), 'a'.repeat(210));
  expect(within(sheet).getByLabelText('Your words')).toHaveValue('a'.repeat(200));
});

test('a 200-character sticker stays within its width', async () => {
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Add words' }));
  const sheet = screen.getByRole('dialog', { name: 'Words' });
  await u.type(within(sheet).getByLabelText('Your words'), 'b'.repeat(200));
  await u.click(within(sheet).getByRole('button', { name: 'Add' }));
  const sticker = await screen.findByText('b'.repeat(200));
  expect(sticker.style.maxWidth).toBe('280px');
});

test('a card can take a tone', async () => {
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Add words' }));
  const sheet = screen.getByRole('dialog', { name: 'Words' });
  expect(within(sheet).queryByRole('radiogroup', { name: 'Tone' })).not.toBeInTheDocument();
  await u.type(within(sheet).getByLabelText('Your words'), 'Patience');
  await u.click(within(sheet).getByRole('radio', { name: 'Card' }));
  await u.click(within(sheet).getByRole('radio', { name: 'Dusk' }));
  await u.click(within(sheet).getByRole('button', { name: 'Add' }));
  expect(await screen.findByText('Patience')).toHaveClass('card', 'tone-dusk');
});

test('adds a picture with its shape', async () => {
  const u = await edit();
  await u.upload(screen.getByLabelText('Add picture'), new File(['x'], 'p.png', { type: 'image/png' }));
  await waitFor(async () => expect(await listItems(B)).toHaveLength(1));
  const [saved] = await listItems(B);
  expect(saved).toMatchObject({ kind: 'picture', aspect: 1.5, page: 0 });
  expect(await db.blobs.get(saved.blobId!)).toBeDefined();
  expect(image.compressImage).toHaveBeenCalledWith(expect.any(File), 1200);
});

test("a photo that can't be read says so", async () => {
  vi.mocked(image.compressImage).mockRejectedValueOnce(new Error('bad'));
  const u = await edit();
  await u.upload(screen.getByLabelText('Add picture'), new File(['x'], 'p.png', { type: 'image/png' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't add that photo. Try another.");
  expect(await listItems(B)).toHaveLength(0);
  expect(await db.blobs.count()).toBe(0);
});

test('select, layer, move pages and delete with undo', async () => {
  const a = await word('abundance', { z: 0 });
  await word('gratitude', { z: 1 });
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Words: abundance' }));
  expect(screen.getByRole('button', { name: 'Resize or rotate' })).toBeInTheDocument();
  await u.click(screen.getByRole('button', { name: 'Bring to front' }));
  await waitFor(async () => expect((await db.boardItems.get(a.id))!.z).toBe(2));
  await u.click(screen.getByRole('button', { name: 'Move to page 2' }));
  await waitFor(async () => expect((await db.boardItems.get(a.id))!.page).toBe(1));
  const page2 = screen.getByRole('region', { name: 'Page 2' });
  await u.click(await within(page2).findByRole('button', { name: 'Words: abundance' }));
  expect(screen.getByRole('button', { name: 'Move to page 1' })).toBeInTheDocument();
  await u.click(screen.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(screen.queryByText('abundance')).not.toBeInTheDocument());
  expect(screen.getByRole('status')).toHaveTextContent('Removed from your board');
  await u.click(screen.getByRole('button', { name: 'Undo' }));
  expect(await screen.findByText('abundance')).toBeInTheDocument();
});

test('tapping the empty page clears the selection', async () => {
  await word('abundance');
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Words: abundance' }));
  expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  await u.click(screen.getByRole('region', { name: 'Page 1' }));
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
});

test('dragging moves it and saves once', async () => {
  const a = await word('abundance');
  await edit();
  const item = screen.getByRole('button', { name: 'Words: abundance' });
  fireEvent.pointerDown(item, { pointerId: 1, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(item, { pointerId: 1, clientX: 115, clientY: 95 });
  fireEvent.pointerMove(item, { pointerId: 1, clientX: 130, clientY: 90 });
  expect(boards.updateItem).not.toHaveBeenCalled();
  fireEvent.pointerUp(item, { pointerId: 1, clientX: 130, clientY: 90 });
  await waitFor(async () => expect(await db.boardItems.get(a.id)).toMatchObject({ x: 330, y: 390 }));
  expect(boards.updateItem).toHaveBeenCalledTimes(1);
});

test('the handle resizes and turns it', async () => {
  const a = await word('abundance');
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Words: abundance' }));
  const handle = screen.getByRole('button', { name: 'Resize or rotate' });
  fireEvent.pointerDown(handle, { pointerId: 2, clientX: 400, clientY: 400 });
  fireEvent.pointerMove(handle, { pointerId: 2, clientX: 300, clientY: 600 });
  fireEvent.pointerUp(handle, { pointerId: 2, clientX: 300, clientY: 600 });
  await waitFor(async () => expect((await db.boardItems.get(a.id))!.scale).toBeCloseTo(2));
  const saved = (await db.boardItems.get(a.id))!;
  expect(saved.rotate).toBeCloseTo(90);
  expect(saved).toMatchObject({ x: 300, y: 400 });
});

test('arrow keys nudge and stay on the page', async () => {
  const a = await word('abundance', { x: 598 });
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Words: abundance' }));
  await u.keyboard('{ArrowRight}');
  await waitFor(async () => expect((await db.boardItems.get(a.id))!.x).toBe(600));
  await u.keyboard('{ArrowUp}');
  await waitFor(async () => expect((await db.boardItems.get(a.id))!.y).toBe(395));
  await u.keyboard('{Delete}');
  await waitFor(async () => expect(await listItems(B)).toHaveLength(0));
});

test('edit words changes text and style', async () => {
  await word('abundance');
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Words: abundance' }));
  await u.click(screen.getByRole('button', { name: 'Edit words' }));
  const sheet = screen.getByRole('dialog', { name: 'Words' });
  const box = within(sheet).getByLabelText('Your words');
  expect(box).toHaveValue('abundance');
  await u.clear(box);
  await u.type(box, 'gratitude');
  await u.click(within(sheet).getByRole('radio', { name: 'Handwriting' }));
  await u.click(within(sheet).getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('gratitude')).toHaveClass('sticker', 'hand');
});

test('adds a sticker from the sticker sheet', async () => {
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Add sticker' }));
  const sheet = screen.getByRole('dialog', { name: 'Stickers' });
  await u.click(within(sheet).getByRole('button', { name: 'Heart' }));
  const page1 = screen.getByRole('region', { name: 'Page 1' });
  expect(await within(page1).findByRole('button', { name: 'Sticker: Heart' })).toBeInTheDocument();
  const [saved] = await listItems(B);
  expect(saved).toMatchObject({ kind: 'sticker', sticker: 'heart', page: 0 });
  expect(screen.queryByRole('dialog', { name: 'Stickers' })).not.toBeInTheDocument();
});

test('new photos get a polaroid frame, and the frame can be changed', async () => {
  const u = await edit();
  await u.upload(screen.getByLabelText('Add picture'), new File(['x'], 'p.png', { type: 'image/png' }));
  await waitFor(async () => expect(await listItems(B)).toHaveLength(1));
  const [saved] = await listItems(B);
  expect(saved.frame).toBe('polaroid');
  await u.click(await screen.findByRole('button', { name: 'Picture' }));
  await u.click(screen.getByRole('button', { name: 'Frame: Polaroid' }));
  expect(boards.updateItem).toHaveBeenLastCalledWith(saved.id, { frame: 'tape' });
  await u.click(await screen.findByRole('button', { name: 'Frame: Taped' }));
  expect(boards.updateItem).toHaveBeenLastCalledWith(saved.id, { frame: 'none' });
  await u.click(await screen.findByRole('button', { name: 'Frame: Plain' }));
  expect(boards.updateItem).toHaveBeenLastCalledWith(saved.id, { frame: 'polaroid' });
});

test('+ Page adds a blank page, a piece can move there, and an empty page can be removed', async () => {
  const a = await word('abundance');
  const u = await edit();
  expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Remove page' })).not.toBeInTheDocument();
  await u.click(screen.getByRole('button', { name: 'Add page' }));
  expect(await screen.findByRole('region', { name: 'Page 3' })).toBeInTheDocument();
  expect(await screen.findByText('Page 3 of 3')).toBeInTheDocument();
  // The new page is empty, so it can go again.
  expect(screen.getByRole('button', { name: 'Remove page' })).toBeInTheDocument();

  await u.click(screen.getByRole('button', { name: 'Words: abundance' }));
  await u.selectOptions(screen.getByRole('combobox', { name: 'Move to page' }), '3');
  await waitFor(async () => expect((await db.boardItems.get(a.id))!.page).toBe(2));
  const page3 = screen.getByRole('region', { name: 'Page 3' });
  expect(await within(page3).findByRole('button', { name: 'Words: abundance' })).toBeInTheDocument();
});

test('Remove page drops an empty page and keeps the rest', async () => {
  await word('abundance');
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Add page' }));
  await u.click(await screen.findByRole('button', { name: 'Remove page' }));
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Page 3' })).not.toBeInTheDocument());
  expect(await screen.findByText(/of 2$/)).toBeInTheDocument();
  expect(screen.getByText('abundance')).toBeInTheDocument();
});

test('at six pages + Page stops', async () => {
  const u = await edit();
  for (let k = 0; k < 4; k++) await u.click(screen.getByRole('button', { name: 'Add page' }));
  expect(await screen.findByRole('region', { name: 'Page 6' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add page' })).toBeDisabled();
});

test('Edit opens on the page she was looking at', async () => {
  await boards.addPage(B);
  const u = userEvent.setup();
  ui();
  await u.click(await screen.findByRole('button', { name: 'Next page' }));
  await u.click(screen.getByRole('button', { name: 'Next page' }));
  expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();
  await u.click(screen.getByRole('button', { name: 'Edit' }));
  expect(await screen.findByText('Page 3 of 3')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Remove page' })).toBeInTheDocument();
});

test('Remove page on a page with pieces says what to do instead of hiding', async () => {
  await boards.addPage(B);
  await word('abundance');
  const u = await edit();
  await u.click(screen.getByRole('button', { name: 'Remove page' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Move or delete the pieces on this page first.');
  expect(screen.getByText('abundance')).toBeInTheDocument();
  expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
});
