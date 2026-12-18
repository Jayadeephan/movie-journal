import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { addMovie, getMovie } from '../db/movies';
import { addEntry } from '../db/diary';
import { ToastProvider } from '../components/toast';
import { putBlob } from '../db/blobs';
import TicketScreen from './TicketScreen';

beforeEach(resetDb);

const ui = (id: string) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[`/movies/${id}`]}>
        <Routes>
          <Route path="/movies" element={<p>WALL</p>} />
          <Route path="/movies/:id" element={<TicketScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

const kx = () => addMovie({ title: 'Kaadhal Express', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX', note: 'Cried twice. Not sorry.' });

test('renders the ticket fields', async () => {
  const m = await kx();
  ui(m.id);
  expect(await screen.findByRole('heading', { name: 'Kaadhal Express' })).toBeInTheDocument();
  expect(screen.getByText('12-12-2026 · Saturday')).toBeInTheDocument();
  expect(screen.getByText('INOX')).toBeInTheDocument();
  expect(screen.getByText('Theatre')).toBeInTheDocument();
  expect(screen.getByText('Cried twice. Not sorry.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `/movies/${m.id}/edit`);
  expect(screen.getByRole('link', { name: 'Write about this movie' })).toHaveAttribute('href', `/diary/new?movie=${m.id}`);
});

test('delete returns to the wall, and Undo restores', async () => {
  const m = await kx();
  const u = userEvent.setup();
  ui(m.id);
  await u.click(await screen.findByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('WALL')).toBeInTheDocument();
  expect((await getMovie(m.id))?.deletedAt).toBeTruthy();
  expect(screen.getByRole('status')).toHaveTextContent('Movie removed');
  await u.click(screen.getByRole('button', { name: 'Undo' }));
  expect((await getMovie(m.id))?.deletedAt).toBeUndefined();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('linked diary entries are listed', async () => {
  const m = await kx();
  const e = await addEntry({ date: '2026-12-13', title: 'Still thinking about it', body: 'So much', photoIds: [], movieId: m.id });
  await addEntry({ date: '2026-12-14', body: 'First line here\nsecond', photoIds: [], movieId: m.id });
  ui(m.id);
  expect(await screen.findByRole('link', { name: /Still thinking about it/ })).toHaveAttribute('href', `/diary/${e.id}`);
  expect(screen.getByRole('link', { name: /First line here/ })).toBeInTheDocument();
});

test('unknown id shows a gentle message', async () => {
  ui('nope');
  expect(await screen.findByText("This movie isn't here anymore.")).toBeInTheDocument();
});

test('a just-saved movie prints its ticket and says it is on the wall', async () => {
  const m = await kx();
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[{ pathname: `/movies/${m.id}`, state: { fresh: true } }]}>
        <Routes>
          <Route path="/movies/:id" element={<TicketScreen />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
  expect(await screen.findByRole('status')).toHaveTextContent('Added to your wall');
  expect(screen.getByRole('article')).toHaveClass('printing');
});

test('opening an old ticket does not replay the print', async () => {
  const m = await kx();
  ui(m.id);
  await screen.findByRole('heading', { name: 'Kaadhal Express' });
  expect(screen.queryByText('Added to your wall')).not.toBeInTheDocument();
  expect(screen.getByRole('article')).not.toHaveClass('printing');
});

test('the poster also fills a soft backdrop, and the stub labels when and where', async () => {
  const posterId = await putBlob(new Blob(['p'], { type: 'image/jpeg' }));
  const m = await addMovie({ title: 'Kaadhal Express', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX', posterId });
  const { container } = ui(m.id);
  await screen.findByRole('img', { name: 'Poster of Kaadhal Express' });
  expect(container.querySelector('.ticket-backdrop img')).toHaveAttribute('src', expect.stringMatching(/^blob:/));
  expect(screen.getByText('When')).toBeInTheDocument();
  expect(screen.getByText('Where')).toBeInTheDocument();
});

test('rating and the heart can be changed right on the ticket; rewatch shows as a tag', async () => {
  const m = await addMovie({ title: 'Again', watchedOn: '2026-12-12', venue: 'theatre', place: 'INOX', rewatch: true });
  const u = userEvent.setup();
  ui(m.id);
  expect(await screen.findByText('Rewatch')).toBeInTheDocument();
  screen.getByRole('slider', { name: 'Rating' }).focus();
  await u.keyboard('{End}');
  await u.click(screen.getByRole('button', { name: 'Favourite' }));
  await vi.waitFor(async () => expect(await getMovie(m.id)).toMatchObject({ rating: 5, fav: true }));
});
