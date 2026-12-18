import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addSeries, getSeries, listSeries } from '../db/series';
import { downloadPoster, searchSeries } from '../lib/tmdb';
import SeriesForm from './SeriesForm';

vi.mock('../lib/tmdb', () => ({
  hasTmdb: () => true,
  searchMovies: vi.fn(async () => []),
  searchSeries: vi.fn(async () => []),
  downloadPoster: vi.fn(async () => new Blob(['p'], { type: 'image/jpeg' })),
}));

beforeEach(async () => {
  await resetDb();
  vi.mocked(searchSeries).mockReset().mockResolvedValue([]);
  vi.mocked(downloadPoster).mockReset().mockResolvedValue(new Blob(['p'], { type: 'image/jpeg' }));
});

const ui = (onSaved = vi.fn(), initial?: Parameters<typeof SeriesForm>[0]['initial']) =>
  render(<MemoryRouter><SeriesForm onSaved={onSaved} initial={initial} /></MemoryRouter>);

test('saves a watching season with service from a chip', async () => {
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Panchayat');
  await u.type(screen.getByLabelText('Season'), '3');
  await u.click(screen.getByRole('button', { name: 'Prime Video' }));
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const [s] = await listSeries();
  expect(s).toMatchObject({ title: 'Panchayat', season: 3, place: 'Prime Video', status: 'watching' });
  expect(s.finishedOn).toBeUndefined();
});

test.each(['', '0', 'abc', '120'])('season %j is saved as no season', async (typed) => {
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Show');
  fireEvent.change(screen.getByLabelText('Season'), { target: { value: typed } });
  await u.click(screen.getByRole('button', { name: 'Netflix' }));
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect((await listSeries())[0].season).toBeUndefined();
});

test('finished needs a finish date on or after the start', async () => {
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Show');
  await u.click(screen.getByRole('button', { name: 'Netflix' }));
  fireEvent.change(screen.getByLabelText('Started'), { target: { value: '2026-12-10' } });
  await u.click(screen.getByRole('button', { name: 'Finished' }));
  fireEvent.change(screen.getByLabelText('Finished on'), { target: { value: '2026-12-01' } });
  await u.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("The finish date can't be before the start date");
  expect(onSaved).not.toHaveBeenCalled();
  expect(await listSeries()).toHaveLength(0);
});

test('picking a search result fetches the poster after saving', async () => {
  vi.mocked(searchSeries).mockResolvedValue([{ tmdbId: 5, title: 'Panchayat', year: 2020, posterPath: '/p.jpg' }]);
  let release!: (b: Blob) => void;
  vi.mocked(downloadPoster).mockReturnValue(new Promise((r) => (release = r)));
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Panch');
  await u.click(await screen.findByRole('button', { name: /Panchayat.*2020/ }));
  await u.click(screen.getByRole('button', { name: 'Netflix' }));
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const id = (await listSeries())[0].id;
  expect((await getSeries(id))?.posterId).toBeUndefined();
  release(new Blob(['p'], { type: 'image/jpeg' }));
  await waitFor(async () => expect((await getSeries(id))?.posterId).toBeTruthy());
  expect((await getSeries(id))?.tmdbId).toBe(5);
});

test('edit mode pre-fills and moving back to watching clears the finish date', async () => {
  const s = await addSeries({ title: 'Kota Factory', season: 2, place: 'Netflix', startedOn: '2026-11-01', finishedOn: '2026-11-20', status: 'finished' });
  const u = userEvent.setup();
  const onSaved = vi.fn();
  ui(onSaved, s);
  expect(screen.getByLabelText('Title')).toHaveValue('Kota Factory');
  expect(screen.getByLabelText('Season')).toHaveValue('2');
  expect(screen.getByLabelText('Finished on')).toHaveValue('2026-11-20');
  await u.click(screen.getByRole('button', { name: 'Watching' }));
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const saved = await getSeries(s.id);
  expect(saved?.status).toBe('watching');
  expect(saved?.finishedOn).toBeUndefined();
});

test('the ticket preview shows the show and season, and Yesterday sets the start date', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T10:00:00Z'));
  const u = userEvent.setup();
  ui();
  await u.type(screen.getByLabelText('Title'), 'Paper Moons');
  await u.type(screen.getByLabelText('Season'), '3');
  await u.click(screen.getByRole('button', { name: 'Yesterday' }));
  expect(screen.getByLabelText('Started')).toHaveValue('2026-12-15');
  const preview = document.querySelector('.form-ticket')!;
  expect(preview).toHaveTextContent('Paper Moons');
  expect(preview).toHaveTextContent('Season 3');
  expect(preview).toHaveTextContent('15 Dec 2026');
  vi.useRealTimers();
});

test('saves a rating and the heart', async () => {
  const onSaved = vi.fn();
  const u = userEvent.setup();
  ui(onSaved);
  await u.type(screen.getByLabelText('Title'), 'Show Q');
  await u.click(screen.getByRole('button', { name: 'Netflix' }));
  screen.getByRole('slider', { name: 'Rating' }).focus();
  await u.keyboard('{End}');
  await u.click(screen.getByRole('button', { name: 'Favourite' }));
  await u.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const [s] = await listSeries();
  expect(s).toMatchObject({ rating: 5, fav: true });
});
