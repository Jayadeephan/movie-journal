import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addSeries } from '../db/series';
import SeriesWall from './SeriesWall';

beforeEach(async () => {
  await resetDb();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
});
afterEach(() => vi.useRealTimers());

const ui = () => render(<MemoryRouter><SeriesWall /></MemoryRouter>);

test('empty state invites the first series', async () => {
  ui();
  expect(await screen.findByRole('link', { name: "Add a series you're watching" })).toHaveAttribute('href', '/series/new');
  expect(screen.getByText('Every show you watch lands here, season by season.')).toBeInTheDocument();
});

test('watching shelf and finished wall', async () => {
  await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  await addSeries({ title: 'Kota Factory', place: 'Netflix', startedOn: '2026-12-05', status: 'watching' });
  await addSeries({ title: 'Done Show', place: 'Netflix', startedOn: '2026-11-01', finishedOn: '2026-12-10', status: 'finished' });
  await addSeries({ title: 'Meh Show', place: 'ZEE5', startedOn: '2026-11-01', finishedOn: '2026-11-12', status: 'dropped' });
  ui();
  expect(await screen.findByRole('heading', { level: 1, name: 'Your series' })).toBeInTheDocument();
  const shelf = screen.getByRole('region', { name: 'Watching now' });
  expect(within(shelf).getAllByRole('link')).toHaveLength(2);
  expect(within(shelf).getByRole('link', { name: /Panchayat, Season 3, Prime Video/ })).toBeInTheDocument();
  const months = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => t !== 'Watching now');
  expect(months).toEqual(['December', 'November']);
  expect(screen.getByText('Dropped')).toBeInTheDocument();
  expect(screen.getByText('1 show')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Add a series' })).toHaveAttribute('href', '/series/new');
});

test('tapping Finished moves it to the wall', async () => {
  await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  const u = userEvent.setup();
  ui();
  await u.click(await screen.findByRole('button', { name: 'Finished Panchayat' }));
  expect(await screen.findByRole('heading', { level: 2, name: 'December' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Watching now' })).not.toBeInTheDocument();
});

test('offers to find posters for seasons that have none', async () => {
  await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  await addSeries({ title: 'Kota Factory', season: 2, place: 'Netflix', startedOn: '2026-10-01', finishedOn: '2026-10-09', status: 'finished', posterId: 'b1' });
  ui();
  expect(await screen.findByRole('link', { name: 'Find posters for 1' })).toHaveAttribute('href', '/posters');
});

test('Finished is a round tick sitting on the poster, not a separate word button', async () => {
  await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  ui();
  const tick = await screen.findByRole('button', { name: 'Finished Panchayat' });
  expect(tick).toHaveClass('finish-tick');
  expect(tick).toHaveTextContent('✓');
  expect(tick).not.toHaveTextContent('Finished');
});
