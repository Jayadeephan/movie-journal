import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie, listMovies } from '../db/movies';
import { addWish, listWishes } from '../db/watchlist';
import { searchMovies } from '../lib/tmdb';
import { ToastProvider } from '../components/toast';
import PosterWall from './PosterWall';
import AddWishScreen from './AddWishScreen';
import AddMovieScreen from './AddMovieScreen';
import TicketScreen from './TicketScreen';

vi.mock('../lib/tmdb', () => ({
  hasTmdb: () => true,
  searchMovies: vi.fn(async () => []),
  downloadPoster: vi.fn(async () => new Blob(['p'], { type: 'image/jpeg' })),
  movieRuntime: vi.fn(async () => undefined),
}));

beforeEach(async () => {
  await resetDb();
  vi.mocked(searchMovies).mockReset().mockResolvedValue([]);
});

const app = (path: string) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/movies" element={<PosterWall />} />
          <Route path="/movies/new" element={<AddMovieScreen />} />
          <Route path="/movies/wish" element={<AddWishScreen />} />
          <Route path="/movies/:id" element={<TicketScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

test('adds a film to Want to watch from search, with its poster', async () => {
  vi.mocked(searchMovies).mockResolvedValue([{ tmdbId: 11, title: 'Someday Film', year: 2025, posterPath: '/s.jpg' }]);
  const u = userEvent.setup();
  app('/movies/wish');
  await u.type(screen.getByLabelText('Title'), 'Some');
  await u.click(await screen.findByRole('button', { name: /Someday Film.*2025/ }));
  await u.click(screen.getByRole('button', { name: 'Add to Want to watch' }));
  await waitFor(async () => expect(await listWishes()).toHaveLength(1));
  await waitFor(async () => expect((await listWishes())[0].posterId).toBeTruthy());
  expect((await listWishes())[0]).toMatchObject({ title: 'Someday Film', year: 2025, tmdbId: 11 });
});

test('the wall shows the shelf; "Watched it" opens Add a movie filled in, and saving takes it off the list', async () => {
  await addMovie({ title: 'Seen', watchedOn: '2026-12-01', venue: 'theatre', place: 'PVR' });
  await addWish({ title: 'Next Up', year: 2024, tmdbId: 21 });
  const u = userEvent.setup();
  app('/movies');
  const shelf = await screen.findByRole('region', { name: 'Want to watch' });
  await u.click(within(shelf).getByRole('button', { name: 'Next Up' }));
  const sheet = screen.getByRole('dialog', { name: 'Next Up' });
  await u.click(within(sheet).getByRole('button', { name: 'Watched it' }));
  expect(await screen.findByLabelText('Title')).toHaveValue('Next Up');
  await u.type(screen.getByLabelText('Place'), 'Netflix');
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(async () => expect((await listMovies()).map((m) => m.title)).toContain('Next Up'));
  expect((await listMovies()).find((m) => m.title === 'Next Up')).toMatchObject({ tmdbId: 21, year: 2024 });
  await waitFor(async () => expect(await listWishes()).toHaveLength(0));
});

test('a wish can be removed', async () => {
  await addMovie({ title: 'Seen', watchedOn: '2026-12-01', venue: 'theatre', place: 'PVR' });
  await addWish({ title: 'Changed Mind' });
  const u = userEvent.setup();
  app('/movies');
  await u.click(await screen.findByRole('button', { name: 'Changed Mind' }));
  await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }));
  await waitFor(async () => expect(await listWishes()).toHaveLength(0));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('with no wishes the shelf invites her to add one', async () => {
  await addMovie({ title: 'Seen', watchedOn: '2026-12-01', venue: 'theatre', place: 'PVR' });
  app('/movies');
  const shelf = await screen.findByRole('region', { name: 'Want to watch' });
  expect(within(shelf).getByRole('link', { name: /Add a film/ })).toHaveAttribute('href', '/movies/wish');
});
