import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie } from '../db/movies';
import { putBlob } from '../db/blobs';
import { addEntry } from '../db/diary';
import { addSeries } from '../db/series';
import { setName } from '../lib/profile';
import { addItem, startBoard } from '../db/boards';
import Home from './Home';

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T15:30:00Z')); // 21:00 IST
});
afterEach(() => vi.useRealTimers());

const ui = () => render(<MemoryRouter><Home /></MemoryRouter>);

test('greets by time of day and offers the two quick actions', async () => {
  ui();
  expect(await screen.findByRole('heading', { level: 1, name: 'Good evening' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Log a movie' })).toHaveAttribute('href', '/movies/new');
  expect(screen.getByRole('link', { name: 'Write today' })).toHaveAttribute('href', '/diary/new');
  expect(screen.getByRole('link', { name: /Vision board/ })).toHaveAttribute('href', '/vision');
});

test('uses her name when set', async () => {
  setName('Janani');
  ui();
  expect(await screen.findByRole('heading', { level: 1, name: 'Good evening, Janani' })).toBeInTheDocument();
});

test('shows the latest movie, this month so far, and on-this-day memories', async () => {
  const last = await addMovie({ title: 'Salt Road', watchedOn: '2025-12-15', venue: 'theatre', place: 'PVR' });
  await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  await addMovie({ title: 'Kaadhal Express', watchedOn: '2026-12-14', venue: 'theatre', place: 'INOX' });
  await addEntry({ date: '2024-12-15', title: 'Birthday dinner', body: 'x', photoIds: [] });
  ui();
  const latest = await screen.findByRole('region', { name: 'Latest movie' });
  expect(within(latest).getByText('Kaadhal Express', { selector: '.hero-title' })).toBeInTheDocument();
  const month = screen.getByRole('region', { name: 'December so far' });
  expect(within(month).getByText('2').nextSibling).toHaveTextContent('films');
  const memories = screen.getByRole('region', { name: 'On this day' });
  expect(within(memories).getByRole('link', { name: /Salt Road/ })).toHaveAttribute('href', `/movies/${last.id}`);
  expect(within(memories).getByText(/1 year ago/)).toBeInTheDocument();
  expect(within(memories).getByRole('link', { name: /Birthday dinner/ })).toBeInTheDocument();
  expect(within(memories).getByText(/2 years ago/)).toBeInTheDocument();
});

test('no memories → that section is not shown', async () => {
  await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  ui();
  await screen.findByRole('region', { name: 'Latest movie' });
  expect(screen.queryByRole('region', { name: 'On this day' })).not.toBeInTheDocument();
});

test('currently watching lists shows in progress, and on this day includes finished seasons', async () => {
  const w = await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  const old = await addSeries({ title: 'Kota Factory', season: 2, place: 'Netflix', startedOn: '2025-11-20', finishedOn: '2025-12-15', status: 'finished' });
  ui();
  const now = await screen.findByRole('region', { name: 'Currently watching' });
  expect(within(now).getByRole('link', { name: /Panchayat/ })).toHaveAttribute('href', `/series/${w.id}`);
  const memories = screen.getByRole('region', { name: 'On this day' });
  expect(within(memories).getByRole('link', { name: /Kota Factory · Season 2/ })).toHaveAttribute('href', `/series/${old.id}`);
});

test('currently watching is hidden when nothing is in progress', async () => {
  await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  ui();
  await screen.findByRole('region', { name: 'Latest movie' });
  expect(screen.queryByRole('region', { name: 'Currently watching' })).not.toBeInTheDocument();
});

test("Home shows a preview of this year's board", async () => {
  const b = await startBoard(2026);
  await addItem({ boardId: b.id, page: 0, kind: 'words', x: 300, y: 400, scale: 1, rotate: 0, z: 0, text: 'abundance', style: 'strip' });
  ui();
  const link = await screen.findByRole('link', { name: /Vision board/ });
  expect(await within(link).findByText('abundance')).toBeInTheDocument();
  expect(link).toHaveTextContent('Your 2026 board');
  expect(link).toHaveAttribute('href', '/vision');
});

test('Home invites her to start this year\'s board when there is none', async () => {
  ui();
  const link = await screen.findByRole('link', { name: /Vision board/ });
  expect(link).toHaveTextContent('Start your 2026 board');
  expect(link).not.toHaveTextContent('Coming soon');
});

test("shows today's reminder from the board", async () => {
  const b = await startBoard(2026);
  await addItem({ boardId: b.id, page: 0, kind: 'words', x: 300, y: 400, scale: 1, rotate: 0, z: 0, text: 'Dream big', style: 'hand' });
  ui();
  const r = await screen.findByRole('region', { name: "Today's reminder" });
  expect(within(r).getByText('Dream big')).toBeInTheDocument();
  expect(within(r).getByRole('link', { name: 'See your board' })).toHaveAttribute('href', '/vision');
});

test('hides the reminder with no words', async () => {
  const b = await startBoard(2026);
  await addItem({ boardId: b.id, page: 0, kind: 'picture', x: 300, y: 400, scale: 1, rotate: 0, z: 0, blobId: 'x', aspect: 1 });
  ui();
  await screen.findByRole('link', { name: /Vision board/ });
  expect(screen.queryByRole('region', { name: "Today's reminder" })).not.toBeInTheDocument();
});

test('offers Wrapped in December', async () => {
  await addMovie({ title: 'Paper Moons', watchedOn: '2026-05-13', venue: 'streaming', place: 'Netflix' });
  ui();
  expect(await screen.findByRole('link', { name: /Your 2026, wrapped/ })).toHaveAttribute('href', '/wrapped/2026');
});

test('no Wrapped without a film that year', async () => {
  await addMovie({ title: 'Paper Moons', watchedOn: '2025-05-13', venue: 'streaming', place: 'Netflix' });
  ui();
  await screen.findByRole('region', { name: 'Latest movie' });
  expect(screen.queryByRole('link', { name: /wrapped/ })).not.toBeInTheDocument();
});

test('lights the days with a story', async () => {
  const m = await addMovie({ title: 'Salt Road', watchedOn: '2026-03-04', venue: 'theatre', place: 'PVR' });
  await addEntry({ date: '2026-03-04', body: 'x', photoIds: [] });
  ui();
  const dots = await screen.findByRole('region', { name: '2026 in dots' });
  expect(within(dots).getByText('1 day with a story')).toBeInTheDocument();
  await userEvent.click(within(dots).getByRole('button', { name: '4 March: Salt Road, Diary entry' }));
  const line = within(dots).getByRole('status');
  expect(line).toHaveTextContent('04-03-2026');
  expect(within(line).getByRole('link', { name: /Salt Road/ })).toHaveAttribute('href', `/movies/${m.id}`);
  expect(line).toHaveTextContent('Movie · PVR');
});

test('hides the dots with no stories', async () => {
  ui();
  await screen.findByRole('link', { name: /Vision board/ });
  expect(screen.queryByRole('region', { name: '2026 in dots' })).not.toBeInTheDocument();
});

test('a tapped day shows the poster', async () => {
  const posterId = await putBlob(new Blob(['p'], { type: 'image/jpeg' }));
  await addMovie({ title: 'Salt Road', watchedOn: '2026-03-04', venue: 'theatre', place: 'PVR', posterId });
  ui();
  const dots = await screen.findByRole('region', { name: '2026 in dots' });
  await userEvent.click(within(dots).getByRole('button', { name: '4 March: Salt Road' }));
  const link = within(within(dots).getByRole('status')).getByRole('link', { name: /Salt Road/ });
  await waitFor(() => expect(link.querySelector('img')).toHaveAttribute('src', expect.stringMatching(/^blob:/)));
});

test('fans out the films before the latest one, newest first, each opening its page', async () => {
  const ids: string[] = [];
  for (let d = 1; d <= 7; d++) ids.push((await addMovie({ title: `Film ${d}`, watchedOn: `2026-12-0${d}`, venue: 'streaming', place: 'Netflix' })).id);
  ui();
  const fan = await screen.findByRole('list', { name: 'Before that' });
  const links = within(fan).getAllByRole('link');
  expect(links.map((a) => a.getAttribute('aria-label'))).toEqual(['Film 6', 'Film 5', 'Film 4', 'Film 3', 'Film 2']);
  expect(links[0]).toHaveAttribute('href', `/movies/${ids[5]}`);
});

test('no fan with fewer than two earlier films', async () => {
  await addMovie({ title: 'One', watchedOn: '2026-12-01', venue: 'streaming', place: 'Netflix' });
  await addMovie({ title: 'Two', watchedOn: '2026-12-02', venue: 'streaming', place: 'Netflix' });
  ui();
  await screen.findByRole('region', { name: 'Latest movie' });
  expect(screen.queryByRole('list', { name: 'Before that' })).not.toBeInTheDocument();
});

test("a day's dot carries the mood of that day's diary", async () => {
  await addEntry({ date: '2026-12-03', title: 'Sunny', body: 'x', photoIds: [], mood: 'great' });
  ui();
  const dot = await screen.findByRole('button', { name: /3 December/ });
  expect(dot).toHaveClass('mood-great');
});
