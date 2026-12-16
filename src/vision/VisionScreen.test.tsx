import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addItem, startBoard } from '../db/boards';
import { putBlob } from '../db/blobs';
import type { BoardItemInput } from '../db/boards';
import VisionScreen from './VisionScreen';

const at = (iso: string) => vi.setSystemTime(new Date(iso));

beforeEach(async () => {
  await resetDb();
  vi.useFakeTimers({ toFake: ['Date'] });
  at('2026-12-16T10:00:00Z');
});
afterEach(() => vi.useRealTimers());

const ui = () => render(<MemoryRouter><VisionScreen /></MemoryRouter>);

const words = (boardId: string, text: string, page: 0 | 1 = 0): BoardItemInput => ({
  boardId, page, kind: 'words', x: 300, y: 400, scale: 1, rotate: 0, z: 0, text, style: 'strip',
});

test('an empty year offers to start its board', async () => {
  ui();
  await userEvent.click(await screen.findByRole('button', { name: 'Start your 2026 board' }));
  expect(await screen.findByRole('heading', { level: 1, name: '2026 vision board' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
});

test('shows her words and pictures', async () => {
  const b = await startBoard(2026);
  await addItem(words(b.id, 'abundance'));
  const blobId = await putBlob(new Blob(['x'], { type: 'image/jpeg' }));
  await addItem({ boardId: b.id, page: 1, kind: 'picture', x: 300, y: 400, scale: 1, rotate: 0, z: 1, blobId, aspect: 0.75 });
  ui();
  const page1 = await screen.findByRole('region', { name: 'Page 1' });
  expect(await within(page1).findByText('abundance')).toBeInTheDocument();
  const page2 = screen.getByRole('region', { name: 'Page 2' });
  await waitFor(() => expect(page2.querySelector('img')).not.toBeNull());
});

test('a picture missing on this device shows a blank frame', async () => {
  const b = await startBoard(2026);
  await addItem({ boardId: b.id, page: 0, kind: 'picture', x: 300, y: 400, scale: 1, rotate: 0, z: 0, blobId: 'not-here', aspect: 1 });
  ui();
  const page1 = await screen.findByRole('region', { name: 'Page 1' });
  await waitFor(() => expect(page1.querySelector('.picture-missing')).not.toBeNull());
  expect(page1.querySelector('img')).toBeNull();
});

test("December offers next year's board early", async () => {
  await startBoard(2026);
  ui();
  await userEvent.click(await screen.findByRole('button', { name: 'Start your 2027 board' }));
  expect(await screen.findByRole('heading', { level: 1, name: '2027 vision board' })).toBeInTheDocument();
});

test('before December there is no early start', async () => {
  at('2026-11-10T06:00:00Z');
  await startBoard(2026);
  ui();
  expect(await screen.findByRole('heading', { level: 1, name: '2026 vision board' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Start your 2027 board' })).not.toBeInTheDocument();
});

test('on 1 January the new year starts empty and last year is one tap back', async () => {
  at('2027-01-01T06:00:00Z');
  const b = await startBoard(2026);
  await addItem(words(b.id, 'gratitude'));
  ui();
  expect(await screen.findByRole('button', { name: 'Start your 2027 board' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Previous year' }));
  expect(await screen.findByRole('heading', { level: 1, name: '2026 vision board' })).toBeInTheDocument();
  expect(await screen.findByText('gratitude')).toBeInTheDocument();
});

test('viewing shows no editing controls', async () => {
  const b = await startBoard(2026);
  await addItem(words(b.id, 'abundance'));
  ui();
  expect(await screen.findByText('abundance')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Add picture/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
});
