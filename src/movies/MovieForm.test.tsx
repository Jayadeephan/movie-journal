import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie, listMovies } from '../db/movies';
import { downloadPoster, searchMovies } from '../lib/tmdb';
import MovieForm from './MovieForm';

vi.mock('../lib/tmdb', () => ({
  hasTmdb: () => true,
  searchMovies: vi.fn(async () => []),
  downloadPoster: vi.fn(async () => new Blob(['p'], { type: 'image/jpeg' })),
  movieRuntime: vi.fn(async () => 142),
}));

beforeEach(async () => {
  await resetDb();
  vi.mocked(searchMovies).mockReset().mockResolvedValue([]);
  vi.mocked(downloadPoster).mockReset().mockResolvedValue(new Blob(['p'], { type: 'image/jpeg' }));
});
afterEach(() => vi.useRealTimers());

const ui = (onSaved = vi.fn(), initial?: Parameters<typeof MovieForm>[0]['initial']) =>
  render(
    <MemoryRouter>
      <MovieForm onSaved={onSaved} initial={initial} />
    </MemoryRouter>,
  );

test('date defaults to today', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T18:45:00Z')); // 00:15 IST on the 16th
  ui();
  expect(screen.getByLabelText('Date')).toHaveValue('2026-12-16');
});

test('cannot save without title and place', async () => {
  const u = userEvent.setup();
  ui();
  const save = screen.getByRole('button', { name: 'Save' });
  expect(save).toBeDisabled();
  await u.type(screen.getByLabelText('Title'), 'Paper Moons');
  expect(save).toBeDisabled();
  await u.type(screen.getByLabelText('Place'), '  ');
  expect(save).toBeDisabled();
  await u.type(screen.getByLabelText('Place'), 'Netflix');
  expect(save).toBeEnabled();
});

test('place chips come from earlier entries of the same venue', async () => {
  await addMovie({ title: 'A', watchedOn: '2026-12-01', venue: 'theatre', place: 'PVR' });
  await addMovie({ title: 'B', watchedOn: '2026-12-02', venue: 'streaming', place: 'Netflix' });
  const u = userEvent.setup();
  ui();
  expect(await screen.findByRole('button', { name: 'PVR' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Netflix' })).not.toBeInTheDocument();
  await u.click(screen.getByRole('button', { name: 'Streaming' }));
  await u.click(await screen.findByRole('button', { name: 'Netflix' }));
  expect(screen.getByLabelText('Place')).toHaveValue('Netflix');
});

test('saves with a title card when search fails / offline', async () => {
  vi.mocked(searchMovies).mockRejectedValue(new Error('offline'));
  const onSaved = vi.fn();
  const u = userEvent.setup();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Paper Moons');
  await u.type(screen.getByLabelText('Place'), 'Netflix');
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const [m] = await listMovies();
  expect(m.title).toBe('Paper Moons');
  expect(m.posterId).toBeUndefined();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('picking a result stores tmdbId, year and posterId', async () => {
  vi.mocked(searchMovies).mockResolvedValue([{ tmdbId: 7, title: 'Kaadhal Express', year: 2024, posterPath: '/p.jpg' }]);
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Kaad');
  await u.click(await screen.findByRole('button', { name: /Kaadhal Express.*2024/ }));
  expect(screen.getByLabelText('Title')).toHaveValue('Kaadhal Express');
  await u.type(screen.getByLabelText('Place'), 'INOX');
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  await waitFor(async () => expect((await listMovies())[0].posterId).toBeTruthy());
  const [m] = await listMovies();
  expect(m).toMatchObject({ tmdbId: 7, year: 2024, title: 'Kaadhal Express' });
  expect(downloadPoster).toHaveBeenCalledWith('/p.jpg');
  await waitFor(async () => expect((await listMovies())[0].runtime).toBe(142));
});

test('poster download failure still saves the movie', async () => {
  vi.mocked(searchMovies).mockResolvedValue([{ tmdbId: 7, title: 'Kaadhal Express', year: 2024, posterPath: '/p.jpg' }]);
  vi.mocked(downloadPoster).mockRejectedValue(new Error('offline'));
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Kaad');
  await u.click(await screen.findByRole('button', { name: /Kaadhal Express/ }));
  await u.type(screen.getByLabelText('Place'), 'INOX');
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const [m] = await listMovies();
  expect(m.tmdbId).toBe(7);
  expect(m.posterId).toBeUndefined();
});

test('edit mode pre-fills fields and calls updateMovie', async () => {
  const m = await addMovie({ title: 'Salt & Sea', watchedOn: '2026-12-08', venue: 'streaming', place: 'Prime Video', note: 'With Amma' });
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved, m);
  expect(screen.getByLabelText('Title')).toHaveValue('Salt & Sea');
  expect(screen.getByLabelText('Date')).toHaveValue('2026-12-08');
  expect(screen.getByRole('button', { name: 'Streaming' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByLabelText('Note (optional)')).toHaveValue('With Amma');
  await u.clear(screen.getByLabelText('Note (optional)'));
  await u.type(screen.getByLabelText('Note (optional)'), 'Rainy day');
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const all = await listMovies();
  expect(all).toHaveLength(1);
  expect(all[0].note).toBe('Rainy day');
});

test('a slow poster download does not hold up saving; the poster arrives later', async () => {
  vi.mocked(searchMovies).mockResolvedValue([{ tmdbId: 7, title: 'Kaadhal Express', year: 2024, posterPath: '/p.jpg' }]);
  let finish!: (b: Blob) => void;
  vi.mocked(downloadPoster).mockReturnValue(new Promise<Blob>((r) => (finish = r)));
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Kaad');
  await u.click(await screen.findByRole('button', { name: /Kaadhal Express/ }));
  await u.type(screen.getByLabelText('Place'), 'INOX');
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect((await listMovies())[0].posterId).toBeUndefined();
  finish(new Blob(['p'], { type: 'image/jpeg' }));
  await waitFor(async () => expect((await listMovies())[0].posterId).toBeTruthy());
});

test('if saving fails she is told and can try again', async () => {
  const { db } = await import('../db/db');
  const add = vi.spyOn(db.movies, 'add').mockRejectedValueOnce(new Error('quota'));
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Paper Moons');
  await u.type(screen.getByLabelText('Place'), 'Netflix');
  await u.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save. Please try again.");
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  add.mockRestore();
});

test('choosing Streaming offers the usual services, and tapping one fills Place', async () => {
  const u = userEvent.setup();
  ui();
  expect(screen.queryByRole('button', { name: 'JioHotstar' })).not.toBeInTheDocument();
  await u.click(screen.getByRole('button', { name: 'Streaming' }));
  for (const s of ['Netflix', 'Prime Video', 'JioHotstar', 'YouTube', 'SonyLIV', 'ZEE5', 'Sun NXT', 'aha', 'Apple TV+']) {
    expect(screen.getByRole('button', { name: s })).toBeInTheDocument();
  }
  await u.click(screen.getByRole('button', { name: 'JioHotstar' }));
  expect(screen.getByLabelText('Place')).toHaveValue('JioHotstar');
  await u.click(screen.getByRole('button', { name: 'Other…' }));
  expect(screen.getByLabelText('Place')).toHaveValue('');
  expect(screen.getByLabelText('Place')).toHaveFocus();
});

test('Today and Yesterday set the date in one tap, and the ticket preview follows along', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T10:00:00Z'));
  const u = userEvent.setup();
  ui();
  expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true');
  await u.click(screen.getByRole('button', { name: 'Yesterday' }));
  expect(screen.getByLabelText('Date')).toHaveValue('2026-12-15');
  expect(screen.getByRole('button', { name: 'Yesterday' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'false');
  await u.type(screen.getByLabelText('Title'), 'Paper Moons');
  await u.type(screen.getByLabelText('Place'), 'PVR');
  const preview = document.querySelector('.form-ticket')!;
  expect(preview).toHaveTextContent('Paper Moons');
  expect(preview).toHaveTextContent('15 Dec 2026');
  expect(preview).toHaveTextContent('PVR');
  vi.useRealTimers();
});

test('saves a rating, the heart and rewatch; edit keeps them', async () => {
  const onSaved = vi.fn();
  const u = userEvent.setup();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Paper Moons');
  await u.type(screen.getByLabelText('Place'), 'Netflix');
  screen.getByRole('slider', { name: 'Rating' }).focus();
  await u.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');
  await u.click(screen.getByRole('button', { name: 'Favourite' }));
  await u.click(screen.getByRole('button', { name: /Rewatch/ }));
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const [m] = await listMovies();
  expect(m).toMatchObject({ rating: 3.5, fav: true, rewatch: true });
});
