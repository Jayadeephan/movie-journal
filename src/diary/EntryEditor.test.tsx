import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie } from '../db/movies';
import { addSeries } from '../db/series';
import { addEntry, getEntry, listEntries } from '../db/diary';
import { ToastProvider } from '../components/toast';
import EntryEditor from './EntryEditor';

vi.mock('../lib/image', async (orig) => ({
  ...(await orig<typeof import('../lib/image')>()),
  compressImage: vi.fn(async () => new Blob(['img'], { type: 'image/jpeg' })),
}));

beforeEach(resetDb);
afterEach(() => vi.useRealTimers());

const ui = (path: string) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/diary" element={<p>LIST</p>} />
          <Route path="/diary/new" element={<EntryEditor />} />
          <Route path="/diary/:id" element={<EntryEditor />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

const png = (name: string) => new File(['x'], name, { type: 'image/png' });

test('new entry defaults to today and saves once typing stops', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
  const u = userEvent.setup();
  ui('/diary/new');
  expect(screen.getByLabelText('Date')).toHaveValue('2026-12-15');
  expect(await listEntries()).toHaveLength(0);
  await u.type(screen.getByLabelText('Write'), 'Long day');
  await waitFor(async () => expect(await listEntries()).toHaveLength(1), { timeout: 2500 });
  await u.type(screen.getByLabelText('Write'), ', but the sunset');
  await waitFor(async () => expect((await listEntries())[0].body).toBe('Long day, but the sunset'), { timeout: 2500 });
  expect(await listEntries()).toHaveLength(1);
});

test('an untouched new entry is never saved', async () => {
  const u = userEvent.setup();
  ui('/diary/new');
  await u.click(screen.getByRole('link', { name: 'Done' }));
  expect(await screen.findByText('LIST')).toBeInTheDocument();
  expect(await listEntries()).toHaveLength(0);
});

test('leaving right after typing still saves', async () => {
  const u = userEvent.setup();
  ui('/diary/new');
  await u.type(screen.getByLabelText('Write'), 'Quick note');
  await u.click(screen.getByRole('link', { name: 'Done' }));
  await waitFor(async () => expect((await listEntries())[0]?.body).toBe('Quick note'));
});

test('opening /diary/new?movie=<id> pre-links that movie', async () => {
  const m = await addMovie({ title: 'Kaadhal Express', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX' });
  ui(`/diary/new?movie=${m.id}`);
  expect(await screen.findByText('Kaadhal Express')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Remove link' })).toBeInTheDocument();
});

test('movie picker lists her movies newest first and filters by title', async () => {
  await addMovie({ title: 'Older Film', watchedOn: '2026-11-01', venue: 'theatre', place: 'PVR' });
  await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  const u = userEvent.setup();
  ui('/diary/new');
  await u.click(screen.getByRole('button', { name: 'Link a movie or series' }));
  const opts = await screen.findAllByRole('button', { name: /Film|Moons/ });
  expect(opts.map((b) => b.textContent)).toEqual([expect.stringContaining('Paper Moons'), expect.stringContaining('Older Film')]);
  await u.type(screen.getByLabelText('Search your movies and series'), 'older');
  expect(screen.queryByRole('button', { name: /Paper Moons/ })).not.toBeInTheDocument();
  await u.click(screen.getByRole('button', { name: /Older Film/ }));
  expect(screen.getByText('Older Film')).toBeInTheDocument();
});

test('a 5th photo is refused', async () => {
  const u = userEvent.setup();
  ui('/diary/new');
  await u.upload(screen.getByLabelText('Add photos'), [png('1.png'), png('2.png'), png('3.png')]);
  await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(3));
  await u.upload(screen.getByLabelText('Add photos'), [png('4.png'), png('5.png')]);
  expect(await screen.findByText('Up to 4 photos per entry')).toBeInTheDocument();
  await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(4));
});

test('delete then undo restores the entry', async () => {
  const e = await addEntry({ date: '2026-12-01', body: 'Keep me', photoIds: [] });
  const u = userEvent.setup();
  ui(`/diary/${e.id}`);
  await u.click(await screen.findByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('LIST')).toBeInTheDocument();
  expect((await getEntry(e.id))?.deletedAt).toBeTruthy();
  await u.click(screen.getByRole('button', { name: 'Undo' }));
  expect((await getEntry(e.id))?.deletedAt).toBeUndefined();
});

test('a failed save is shown and later saves still happen', async () => {
  const { db } = await import('../db/db');
  const e = await addEntry({ date: '2026-12-01', body: 'Start', photoIds: [] });
  const put = vi.spyOn(db.diary, 'put').mockRejectedValueOnce(new Error('quota'));
  const u = userEvent.setup();
  ui(`/diary/${e.id}`);
  await u.type(await screen.findByLabelText('Write'), ' one');
  expect(await screen.findByText("Couldn't save just now. Your words are still here.", {}, { timeout: 2500 })).toBeInTheDocument();
  await u.type(screen.getByLabelText('Write'), ' two');
  await waitFor(async () => expect((await getEntry(e.id))?.body).toBe('Start one two'), { timeout: 2500 });
  expect(screen.queryByText(/Couldn't save/)).not.toBeInTheDocument();
  put.mockRestore();
});

test('linking a series replaces a movie link', async () => {
  const m = await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  const sr = await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  const u = userEvent.setup();
  ui(`/diary/new?movie=${m.id}`);
  await u.type(screen.getByLabelText('Write'), 'Hello');
  await u.click(screen.getByRole('button', { name: 'Remove link' }));
  await u.click(screen.getByRole('button', { name: 'Link a movie or series' }));
  await u.click(await screen.findByRole('button', { name: /Panchayat/ }));
  expect(screen.getByText('Panchayat · Season 3')).toBeInTheDocument();
  await waitFor(async () => {
    const [e] = await listEntries();
    expect(e.seriesId).toBe(sr.id);
    expect(e.movieId).toBeUndefined();
  }, { timeout: 3000 });
});

test('?series= pre-links the series', async () => {
  const sr = await addSeries({ title: 'Panchayat', place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  ui(`/diary/new?series=${sr.id}`);
  expect(await screen.findByText('Panchayat')).toBeInTheDocument();
});

test('a mood can be picked, saved with the entry, and tapped again to clear', async () => {
  const e = await addEntry({ date: '2026-12-10', body: 'A day', photoIds: [] });
  const u = userEvent.setup();
  ui(`/diary/${e.id}`);
  const moods = await screen.findByRole('group', { name: 'Mood' });
  const good = screen.getByRole('button', { name: 'Good' });
  expect(moods).toContainElement(good);
  await u.click(good);
  expect(good).toHaveAttribute('aria-pressed', 'true');
  await waitFor(async () => expect((await getEntry(e.id))!.mood).toBe('good'), { timeout: 2500 });
  await u.click(good);
  await waitFor(async () => expect((await getEntry(e.id))!.mood).toBeUndefined(), { timeout: 2500 });
});

test('an empty page offers a writing prompt that stays the same for that day', async () => {
  const { promptFor } = await import('../lib/mood');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
  ui('/diary/new');
  expect(screen.getByLabelText('Write')).toHaveAttribute('placeholder', promptFor('2026-12-15'));
  expect(promptFor('2026-12-15')).toBe(promptFor('2026-12-15'));
  expect(promptFor('2026-12-15')).not.toBe(promptFor('2026-12-16'));
});
