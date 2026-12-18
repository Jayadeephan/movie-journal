import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addSeries, getSeries } from '../db/series';
import { addEntry } from '../db/diary';
import { ToastProvider } from '../components/toast';
import SeriesTicket from './SeriesTicket';

beforeEach(async () => {
  await resetDb();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
});
afterEach(() => vi.useRealTimers());

const ui = (id: string, state?: unknown) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[{ pathname: `/series/${id}`, state }]}>
        <Routes>
          <Route path="/series" element={<p>SHELF</p>} />
          <Route path="/series/:id" element={<SeriesTicket />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

const pv = () => addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-02', status: 'watching', note: 'Phulera forever' });

test('shows season, service and watching-since line', async () => {
  const s = await pv();
  const e = await addEntry({ date: '2026-12-10', title: 'Pradhan ji!', body: 'x', photoIds: [], seriesId: s.id });
  ui(s.id);
  expect(await screen.findByRole('heading', { level: 1, name: 'Panchayat' })).toBeInTheDocument();
  expect(screen.getByText('Season 3')).toBeInTheDocument();
  expect(screen.getByText('Prime Video')).toBeInTheDocument();
  expect(screen.getByText('Watching since 02-12-2026')).toBeInTheDocument();
  expect(screen.getByText('Phulera forever')).toBeInTheDocument();
  expect(await screen.findByRole('link', { name: /Pradhan ji!/ })).toHaveAttribute('href', `/diary/${e.id}`);
  expect(screen.getByRole('link', { name: 'Write about this series' })).toHaveAttribute('href', `/diary/new?series=${s.id}`);
  expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `/series/${s.id}/edit`);
});

test('Finished button finishes it today and the buttons go away', async () => {
  const s = await pv();
  const u = userEvent.setup();
  ui(s.id);
  await u.click(await screen.findByRole('button', { name: 'Finished' }));
  expect(await screen.findByText('Finished 15-12-2026')).toBeInTheDocument();
  expect(screen.getByText('Started 02-12-2026')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Dropped' })).not.toBeInTheDocument();
  expect((await getSeries(s.id))?.status).toBe('finished');
});

test('Dropped shows when she stopped', async () => {
  const s = await pv();
  const u = userEvent.setup();
  ui(s.id);
  await u.click(await screen.findByRole('button', { name: 'Dropped' }));
  expect(await screen.findByText('Stopped 15-12-2026')).toBeInTheDocument();
});

test('delete offers undo and goes back', async () => {
  const s = await pv();
  const u = userEvent.setup();
  ui(s.id);
  await u.click(await screen.findByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('SHELF')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Series removed');
  await u.click(screen.getByRole('button', { name: 'Undo' }));
  expect((await getSeries(s.id))?.deletedAt).toBeUndefined();
});

test('a just-added series prints its ticket', async () => {
  const s = await pv();
  ui(s.id, { fresh: true });
  expect(await screen.findByRole('status')).toHaveTextContent('Added to your shelf');
  expect(screen.getByRole('article')).toHaveClass('printing');
});

test('a missing series says so', async () => {
  ui('nope');
  expect(await screen.findByText("This series isn't here anymore.")).toBeInTheDocument();
});

test('a show still being watched asks whether she is done with it', async () => {
  const s = await pv();
  ui(s.id);
  const ask = await screen.findByRole('group', { name: 'Done with it?' });
  expect(ask).toContainElement(screen.getByRole('button', { name: 'Finished' }));
  expect(ask).toContainElement(screen.getByRole('button', { name: 'Dropped' }));
});

test('rating and the heart can be changed right on the show page', async () => {
  const s = await addSeries({ title: 'Show R', place: 'Netflix', startedOn: '2026-12-01', status: 'watching' });
  const u = userEvent.setup();
  ui(s.id);
  (await screen.findByRole('slider', { name: 'Rating' })).focus();
  await u.keyboard('{ArrowRight}{ArrowRight}');
  await u.click(screen.getByRole('button', { name: 'Favourite' }));
  await vi.waitFor(async () => expect(await getSeries(s.id)).toMatchObject({ rating: 1, fav: true }));
});
