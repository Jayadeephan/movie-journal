import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie } from '../db/movies';
import { addSeries } from '../db/series';
import { addEntry } from '../db/diary';
import Home from './Home';
import TicketScreen from '../movies/TicketScreen';
import SeriesTicket from '../series/SeriesTicket';
import EntryEditor from '../diary/EntryEditor';

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
});

const app = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/movies/:id" element={<TicketScreen />} />
        <Route path="/series/:id" element={<SeriesTicket />} />
        <Route path="/diary/:id" element={<EntryEditor />} />
      </Routes>
    </MemoryRouter>,
  );

async function films() {
  for (let d = 1; d <= 4; d++) await addMovie({ title: `Film ${d}`, watchedOn: `2026-12-0${d}`, venue: 'streaming', place: 'Netflix' });
}

test('a movie opened from the poster fan goes back to Home', async () => {
  await films();
  app();
  const fan = await screen.findByRole('list', { name: 'Before that' });
  await userEvent.click(within(fan).getByRole('link', { name: 'Film 2' }));
  expect(await screen.findByRole('link', { name: '← Home' })).toHaveAttribute('href', '/');
});

test('the latest movie on Home also goes back to Home', async () => {
  await films();
  app();
  await userEvent.click(await screen.findByRole('link', { name: /Film 4/ }));
  expect(await screen.findByRole('link', { name: '← Home' })).toHaveAttribute('href', '/');
});

test('a show from Currently watching goes back to Home', async () => {
  await addSeries({ title: 'Show A', place: 'Netflix', startedOn: '2026-12-01', status: 'watching' });
  app();
  await userEvent.click(await screen.findByRole('link', { name: /Show A/ }));
  expect(await screen.findByRole('link', { name: '← Home' })).toHaveAttribute('href', '/');
});

test('opened any other way, pages still go back to their own tab', async () => {
  const m = await addMovie({ title: 'Solo', watchedOn: '2026-12-01', venue: 'streaming', place: 'Netflix' });
  const s = await addSeries({ title: 'Show B', place: 'Netflix', startedOn: '2026-12-01', status: 'watching' });
  const e = await addEntry({ date: '2026-12-01', title: 'A day', body: 'x', photoIds: [] });
  const one = app(`/movies/${m.id}`);
  expect(await screen.findByRole('link', { name: '← Movies' })).toHaveAttribute('href', '/movies');
  one.unmount();
  const two = app(`/series/${s.id}`);
  expect(await screen.findByRole('link', { name: '← Series' })).toHaveAttribute('href', '/series');
  two.unmount();
  app(`/diary/${e.id}`);
  expect(await screen.findByRole('link', { name: '← Diary' })).toHaveAttribute('href', '/diary');
});
