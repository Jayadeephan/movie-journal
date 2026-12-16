import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie, getMovie } from '../db/movies';
import { addSeries } from '../db/series';
import { downloadPoster, hasTmdb, searchMovies, searchSeries } from '../lib/tmdb';
import FindPosters from './FindPosters';

vi.mock('../lib/tmdb', () => ({
  hasTmdb: vi.fn(() => true),
  searchMovies: vi.fn(async () => []),
  searchSeries: vi.fn(async () => []),
  downloadPoster: vi.fn(async () => new Blob(['p'], { type: 'image/jpeg' })),
}));

const trap = { tmdbId: 1, title: 'Trap', year: 2024, posterPath: '/trap.jpg' };
const noPic = { tmdbId: 2, title: 'Trap Door', year: 2001 };

beforeEach(async () => {
  await resetDb();
  vi.mocked(hasTmdb).mockReset().mockReturnValue(true);
  vi.mocked(searchMovies).mockReset().mockResolvedValue([trap, noPic]);
  vi.mocked(searchSeries).mockReset().mockResolvedValue([]);
  vi.mocked(downloadPoster).mockReset().mockResolvedValue(new Blob(['p'], { type: 'image/jpeg' }));
});

const ui = () => render(<MemoryRouter><FindPosters /></MemoryRouter>);
const two = async () => {
  const a = await addMovie({ title: 'Trap', watchedOn: '2026-12-14', venue: 'streaming', place: 'Netflix' });
  const b = await addMovie({ title: 'John Doe', watchedOn: '2026-12-12', venue: 'streaming', place: 'Netflix' });
  return { a, b };
};

test('shows the newest entry and its matches with posters only', async () => {
  await two();
  ui();
  expect(await screen.findByRole('heading', { level: 1, name: 'Find posters' })).toBeInTheDocument();
  expect(await screen.findByText('2 left')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'Trap' })).toBeInTheDocument();
  expect(screen.getByText('14-12-2026 · Netflix')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Trap (2024)' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Trap Door/ })).not.toBeInTheDocument();
  expect(searchMovies).toHaveBeenCalledWith('Trap', expect.anything());
});

test('picking a match saves it and moves to the next', async () => {
  const { a } = await two();
  const u = userEvent.setup();
  ui();
  await u.click(await screen.findByRole('button', { name: 'Trap (2024)' }));
  expect(await screen.findByRole('heading', { level: 2, name: 'John Doe' })).toBeInTheDocument();
  expect(screen.getByText('1 left')).toBeInTheDocument();
  expect(downloadPoster).toHaveBeenCalledTimes(1);
  expect(await getMovie(a.id)).toMatchObject({ title: 'Trap', tmdbId: 1, year: 2024 });
  expect((await getMovie(a.id))?.posterId).toBeTruthy();
});

test('a second tap while saving does nothing', async () => {
  await two();
  let release!: (b: Blob) => void;
  vi.mocked(downloadPoster).mockReturnValue(new Promise((r) => (release = r)));
  const u = userEvent.setup();
  ui();
  const btn = await screen.findByRole('button', { name: 'Trap (2024)' });
  await u.click(btn);
  await u.click(btn);
  expect(downloadPoster).toHaveBeenCalledTimes(1);
  release(new Blob(['p'], { type: 'image/jpeg' }));
  expect(await screen.findByRole('heading', { level: 2, name: 'John Doe' })).toBeInTheDocument();
});

test('skip moves on without saving', async () => {
  const { a } = await two();
  const u = userEvent.setup();
  ui();
  await screen.findByRole('button', { name: 'Trap (2024)' });
  await u.click(screen.getByRole('button', { name: 'Skip' }));
  expect(await screen.findByRole('heading', { level: 2, name: 'John Doe' })).toBeInTheDocument();
  expect((await getMovie(a.id))?.posterId).toBeUndefined();
});

test('search a different name', async () => {
  await two();
  const u = userEvent.setup();
  ui();
  await screen.findByRole('button', { name: 'Trap (2024)' });
  await u.click(screen.getByRole('button', { name: 'Search a different name' }));
  const box = screen.getByLabelText('Name to search');
  await u.clear(box);
  await u.type(box, 'Kaadhal{Enter}');
  await waitFor(() => expect(searchMovies).toHaveBeenLastCalledWith('Kaadhal', expect.anything()));
});

test('series use the TV search', async () => {
  await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  vi.mocked(searchSeries).mockResolvedValue([{ tmdbId: 5, title: 'Panchayat', year: 2020, posterPath: '/p.jpg' }]);
  ui();
  expect(await screen.findByRole('heading', { level: 2, name: 'Panchayat · Season 3' })).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Panchayat (2020)' })).toBeInTheDocument();
  expect(searchSeries).toHaveBeenCalledWith('Panchayat', expect.anything());
  expect(searchMovies).not.toHaveBeenCalled();
});

test('no matches, failed search and failed download each say so', async () => {
  await two();
  vi.mocked(searchMovies).mockResolvedValueOnce([]);
  const u = userEvent.setup();
  const view = ui();
  expect(await screen.findByText('No posters found for this name.')).toBeInTheDocument();
  view.unmount();

  vi.mocked(searchMovies).mockRejectedValueOnce(new Error('offline'));
  const view2 = ui();
  expect(await screen.findByText("Couldn't search right now. Check the internet and try again.")).toBeInTheDocument();
  view2.unmount();

  vi.mocked(downloadPoster).mockRejectedValueOnce(new Error('offline'));
  ui();
  await u.click(await screen.findByRole('button', { name: 'Trap (2024)' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't get that poster. Try another, or skip.");
  expect(screen.getByRole('heading', { level: 2, name: 'Trap' })).toBeInTheDocument();
});

test('all done', async () => {
  ui();
  expect(await screen.findByText('Every movie and series has a poster.')).toBeInTheDocument();
});

test('without TMDB set up it says so', async () => {
  await two();
  vi.mocked(hasTmdb).mockReturnValue(false);
  ui();
  expect(await screen.findByText("Poster search isn't available in this copy of the app.")).toBeInTheDocument();
});

test('skipping the last one does not claim every entry has a poster', async () => {
  await addMovie({ title: 'Trap', watchedOn: '2026-12-14', venue: 'streaming', place: 'Netflix' });
  const u = userEvent.setup();
  ui();
  await screen.findByRole('button', { name: 'Trap (2024)' });
  await u.click(screen.getByRole('button', { name: 'Skip' }));
  expect(await screen.findByText("That's the end of the list. Skipped ones will be here next time.")).toBeInTheDocument();
  expect(screen.queryByText('Every movie and series has a poster.')).not.toBeInTheDocument();
});

test('after a failed search, searching the same name again retries', async () => {
  await two();
  vi.mocked(searchMovies).mockRejectedValueOnce(new Error('offline'));
  const u = userEvent.setup();
  ui();
  expect(await screen.findByText("Couldn't search right now. Check the internet and try again.")).toBeInTheDocument();
  await u.click(screen.getByRole('button', { name: 'Search a different name' }));
  await u.click(screen.getByRole('button', { name: 'Search' }));
  expect(await screen.findByRole('button', { name: 'Trap (2024)' })).toBeInTheDocument();
  expect(searchMovies).toHaveBeenCalledTimes(2);
});
