import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie } from '../db/movies';
import PosterWall from './PosterWall';

beforeEach(async () => {
  await resetDb();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
});
afterEach(() => vi.useRealTimers());

const ui = () => render(<MemoryRouter><PosterWall /></MemoryRouter>);

test('empty state invites the first movie and hides stats', async () => {
  ui();
  expect(await screen.findByRole('link', { name: 'Add your first movie' })).toHaveAttribute('href', '/movies/new');
  expect(screen.queryByText('films')).not.toBeInTheDocument();
});

test('groups by month with correct stats', async () => {
  await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  await addMovie({ title: 'Kaadhal Express', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX' });
  await addMovie({ title: 'Salt Road', watchedOn: '2026-11-02', venue: 'theatre', place: 'INOX' });
  ui();
  expect(await screen.findByRole('heading', { level: 1, name: '2026 on screen' })).toBeInTheDocument();
  const months = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(months).toEqual(['December', 'November']);
  const stats = screen.getByRole('list', { name: 'Year in numbers' });
  expect(within(stats).getByText('3').nextSibling).toHaveTextContent('films');
  expect(within(stats).getByText('2').nextSibling).toHaveTextContent('in theatres');
  expect(within(stats).getByText('INOX').nextSibling).toHaveTextContent('your usual spot');
  const link = screen.getByRole('link', { name: /Kaadhal Express/ });
  expect(link.getAttribute('href')).toMatch(/^\/movies\/.+/);
});

test('switching year shows that year only', async () => {
  await addMovie({ title: 'This Year', watchedOn: '2026-03-01', venue: 'theatre', place: 'PVR' });
  await addMovie({ title: 'Last Year', watchedOn: '2025-05-01', venue: 'theatre', place: 'PVR' });
  const u = userEvent.setup();
  ui();
  expect(await screen.findByText('This Year')).toBeInTheDocument();
  expect(screen.queryByText('Last Year')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next year' })).toBeDisabled();
  await u.click(screen.getByRole('button', { name: 'Previous year' }));
  expect(await screen.findByText('Last Year')).toBeInTheDocument();
  expect(screen.queryByText('This Year')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('2025 on screen');
});

test('only past year has entries → opens on that year', async () => {
  await addMovie({ title: 'Old One', watchedOn: '2025-05-01', venue: 'theatre', place: 'PVR' });
  ui();
  expect(await screen.findByRole('heading', { level: 1, name: '2025 on screen' })).toBeInTheDocument();
});

test('movie without poster renders a title card with its title', async () => {
  await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  ui();
  const card = await screen.findByTestId('title-card');
  expect(card).toHaveTextContent('Paper Moons');
  expect(card).toHaveClass('streaming');
});

test('a 200-char Tamil title is clamped', async () => {
  const long = 'காதல் '.repeat(34).trim();
  await addMovie({ title: long, watchedOn: '2026-12-13', venue: 'theatre', place: 'PVR' });
  ui();
  const t = await screen.findByTestId('title-card');
  expect(t.querySelector('.clamp-3')).toHaveTextContent(long);
});

test('each month has a short recap line', async () => {
  await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  await addMovie({ title: 'Kaadhal Express', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX' });
  await addMovie({ title: 'Salt Road', watchedOn: '2026-12-02', venue: 'theatre', place: 'INOX' });
  await addMovie({ title: 'Lone', watchedOn: '2026-11-02', venue: 'streaming', place: 'Netflix' });
  ui();
  expect(await screen.findByText('3 films · 2 in theatres · mostly INOX')).toBeInTheDocument();
  expect(screen.getByText('1 film · Netflix')).toBeInTheDocument();
});

test('no "mostly" when every film was somewhere different', async () => {
  await addMovie({ title: 'A', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  await addMovie({ title: 'B', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX' });
  ui();
  expect(await screen.findByText('2 films · 1 in theatres')).toBeInTheDocument();
});

test('offers to find posters when some are missing', async () => {
  await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  await addMovie({ title: 'Salt Road', watchedOn: '2025-11-02', venue: 'theatre', place: 'INOX' });
  await addMovie({ title: 'Has one', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX', posterId: 'b1' });
  ui();
  expect(await screen.findByRole('link', { name: 'Find posters for 2' })).toHaveAttribute('href', '/posters');
});

test('no poster link when every movie has a poster', async () => {
  await addMovie({ title: 'Has one', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX', posterId: 'b1' });
  ui();
  await screen.findByRole('heading', { level: 1, name: '2026 on screen' });
  expect(screen.queryByRole('link', { name: /Find posters/ })).not.toBeInTheDocument();
});

test('no stray dot under a movie with no place', async () => {
  await addMovie({ title: 'Adarsha Kutumbam', watchedOn: '2026-12-02', venue: 'streaming', place: '' });
  const { container } = ui();
  await screen.findByRole('heading', { level: 1, name: '2026 on screen' });
  expect(container.querySelector('.poster-place')).toBeNull();
});

test('favourites wear a small heart and say so', async () => {
  await addMovie({ title: 'Loved One', watchedOn: '2026-12-01', venue: 'streaming', place: 'Netflix', fav: true });
  await addMovie({ title: 'Just Fine', watchedOn: '2026-12-02', venue: 'streaming', place: 'Netflix' });
  ui();
  const loved = await screen.findByRole('link', { name: /Loved One/ });
  expect(loved).toHaveAccessibleName(/favourite/);
  expect(loved.querySelector('.fav-badge')).not.toBeNull();
  expect(screen.getByRole('link', { name: /Just Fine/ }).querySelector('.fav-badge')).toBeNull();
});

test('the year numbers include hours of films once lengths are known', async () => {
  await addMovie({ title: 'Long One', watchedOn: '2026-03-01', venue: 'theatre', place: 'PVR', runtime: 150 });
  await addMovie({ title: 'Short One', watchedOn: '2026-03-02', venue: 'theatre', place: 'PVR', runtime: 90 });
  ui();
  const stats = await screen.findByRole('list', { name: 'Year in numbers' });
  expect(within(stats).getByText('4').nextSibling).toHaveTextContent('hours');
});
