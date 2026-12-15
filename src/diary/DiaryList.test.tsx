import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie } from '../db/movies';
import { addEntry } from '../db/diary';
import DiaryList from './DiaryList';

beforeEach(resetDb);

const ui = () => render(<MemoryRouter><DiaryList /></MemoryRouter>);

test('empty diary shows the invitation', async () => {
  ui();
  expect(await screen.findByRole('link', { name: 'Write your first entry' })).toHaveAttribute('href', '/diary/new');
});

test('list shows date, weekday, title or first line, and the linked movie', async () => {
  const m = await addMovie({ title: 'Paper Moons', watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' });
  await addEntry({ date: '2026-12-13', body: "Couldn't stop thinking\nmore", photoIds: [], movieId: m.id });
  const e2 = await addEntry({ date: '2026-12-15', title: 'Sunset', body: 'Long day', photoIds: [] });
  ui();
  const links = await screen.findAllByRole('link', { name: /2026/ });
  expect(links[0]).toHaveAttribute('href', `/diary/${e2.id}`);
  expect(links[0]).toHaveTextContent('15-12-2026');
  expect(links[0]).toHaveTextContent('Tuesday');
  expect(links[0]).toHaveTextContent('Sunset');
  expect(links[1]).toHaveTextContent("Couldn't stop thinking");
  expect(links[1]).not.toHaveTextContent('more');
  expect(links[1]).toHaveTextContent('Paper Moons');
});
