import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie } from '../db/movies';
import { addSeries } from '../db/series';
import { addItem, startBoard } from '../db/boards';
import { setName } from '../lib/profile';
import WrappedScreen from './WrappedScreen';

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
});

const ui = (path = '/wrapped/2026') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/wrapped/:year" element={<WrappedScreen />} />
        <Route path="/" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>,
  );

const card = () => screen.getByRole('group');
const next = () => userEvent.click(screen.getByRole('button', { name: 'Next' }));

async function threeFilms() {
  await addMovie({ title: 'Early Bird', watchedOn: '2026-03-02', venue: 'theatre', place: 'PVR' });
  await addMovie({ title: 'Middle Way', watchedOn: '2026-03-20', venue: 'theatre', place: 'PVR' });
  await addMovie({ title: 'Late Show', watchedOn: '2026-05-01', venue: 'streaming', place: 'Netflix' });
}

test('walks through the cards', async () => {
  setName('Asha');
  await threeFilms();
  await addSeries({ title: 'Show A', place: 'Netflix', startedOn: '2026-01-01', finishedOn: '2026-02-01', status: 'finished' });
  ui();
  expect(await screen.findByRole('group', { name: 'Card 1 of 7' })).toHaveTextContent("Asha's 2026, wrapped");
  await next();
  expect(card()).toHaveTextContent('3');
  expect(card()).toHaveTextContent('2 in theatres · 1 streaming');
  await next();
  expect(card()).toHaveTextContent('March');
  await next();
  expect(card()).toHaveTextContent('PVR');
  await next();
  expect(card()).toHaveTextContent(/You finished\s*1\s*show/);
  await next();
  expect(card()).toHaveTextContent('First');
  expect(card()).toHaveTextContent('Early Bird');
  expect(card()).toHaveTextContent('Latest');
  expect(card()).toHaveTextContent('Late Show');
  await next();
  expect(card()).toHaveTextContent("Here's to 2027.");
  await next();
  expect(screen.getByText('Home page')).toBeInTheDocument();
});

test('skips cards with nothing to say', async () => {
  await addMovie({ title: 'Only One', watchedOn: '2026-04-01', venue: 'theatre', place: 'PVR' });
  ui();
  expect(await screen.findByRole('group', { name: 'Card 1 of 3' })).toHaveTextContent('Your 2026, wrapped');
  await next();
  expect(card()).toHaveTextContent('1');
  expect(card()).toHaveTextContent('film');
  await next();
  expect(card()).toHaveTextContent("Here's to 2027.");
});

test('goes back, uses the keyboard and closes', async () => {
  await threeFilms();
  ui();
  await screen.findByRole('group', { name: /Card 1 of/ });
  await next();
  await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
  expect(screen.getByRole('group', { name: /Card 1 of/ })).toBeInTheDocument();
  await userEvent.keyboard('{ArrowRight}');
  expect(screen.getByRole('group', { name: /Card 2 of/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.getByText('Home page')).toBeInTheDocument();
});

test('uses a board word to close the year', async () => {
  await addMovie({ title: 'Only One', watchedOn: '2026-04-01', venue: 'theatre', place: 'PVR' });
  const b = await startBoard(2026);
  await addItem({ boardId: b.id, page: 0, kind: 'words', x: 1, y: 1, scale: 1, rotate: 0, z: 0, text: 'Dream big', style: 'hand' });
  ui();
  await screen.findByRole('group', { name: 'Card 1 of 3' });
  await next();
  await next();
  expect(card()).toHaveTextContent('Dream big');
});

test('a bad year goes Home', async () => {
  ui('/wrapped/abc');
  expect(await screen.findByText('Home page')).toBeInTheDocument();
});

test('the stylesheet still has the full-screen Wrapped layout and its tap zones', async () => {
  // Vitest blanks CSS imports, so read the file itself (tests run from the project root).
  const fsName = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsName)) as { readFileSync(path: string, enc: string): string };
  const css = readFileSync('src/theme.css', 'utf8');
  for (const rule of ['.wrapped {', '.wrapped-card {', '.wrapped-tap {', '.wrapped-tap.next {', '.wrapped-close {']) {
    expect(css, `missing ${rule}`).toContain(rule);
  }
});

test('a film without a poster shows its title once on the start-to-now card', async () => {
  await threeFilms();
  ui();
  await screen.findByRole('group', { name: /Card 1 of/ });
  for (let n = 0; n < 4; n++) await next();
  expect(card()).toHaveTextContent('Your year, start to now');
  expect(screen.getAllByText('Early Bird')).toHaveLength(1);
});

test('hours, favourites and comfort film cards appear when there is something to show', async () => {
  await addMovie({ title: 'Comfy', watchedOn: '2026-02-01', venue: 'streaming', place: 'Netflix', runtime: 120, tmdbId: 3 });
  await addMovie({ title: 'Comfy', watchedOn: '2026-04-01', venue: 'streaming', place: 'Netflix', runtime: 120, tmdbId: 3 });
  await addMovie({ title: 'Loved', watchedOn: '2026-05-01', venue: 'theatre', place: 'PVR', runtime: 120, fav: true, rating: 5 });
  ui();
  await screen.findByRole('group', { name: /Card 1 of/ });
  const seen: string[] = [];
  for (let n = 0; n < 12 && !screen.queryByText('Home page'); n++) {
    seen.push(card().textContent ?? '');
    await next();
  }
  const all = seen.join(' | ');
  expect(all).toMatch(/You spent\s*6\s*hours/);
  expect(all).toMatch(/Your favourites.*Loved/);
  expect(all).toMatch(/Your comfort film\s*Comfy\s*Watched 2 times this year/);
});
