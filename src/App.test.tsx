import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

test('shows five tabs and opens Home by default', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  const tabs = screen.getByRole('navigation', { name: 'Sections' });
  expect([...tabs.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Home', 'Movies', 'Series', 'Diary', 'Vision']);
});

test('settings is reachable', () => {
  window.location.hash = '#/settings';
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
});

test('pages slide forward going deeper, back coming out, and fade between tabs', async () => {
  window.location.hash = '#/';
  const u = userEvent.setup();
  render(<App />);
  const main = screen.getByRole('main');
  await u.click(screen.getByRole('link', { name: 'Movies' }));
  expect(main).toHaveAttribute('data-nav', 'fade');
  await u.click(await screen.findByRole('link', { name: 'Add your first movie' }));
  expect(main).toHaveAttribute('data-nav', 'forward');
  await u.click(screen.getByRole('link', { name: /Movies/, current: false }));
  expect(main).toHaveAttribute('data-nav', 'back');
});

test('browser back (like the iPhone edge swipe) adds no slide of its own', async () => {
  window.location.hash = '#/movies';
  const u = userEvent.setup();
  render(<App />);
  const main = screen.getByRole('main');
  await u.click(await screen.findByRole('link', { name: 'Add your first movie' }));
  expect(main).toHaveAttribute('data-nav', 'forward');
  window.history.back();
  await waitFor(() => expect(main).toHaveAttribute('data-nav', 'none'));
});

test('tapping a poster zooms it into the movie page where the browser can, without the extra slide', async () => {
  const { addMovie } = await import('./db/movies');
  await addMovie({ title: 'Zoomed', watchedOn: '2026-12-01', venue: 'theatre', place: 'PVR' });
  const start = vi.fn((cb: () => void) => {
    cb();
    return { finished: Promise.resolve() };
  });
  Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true });
  window.location.hash = '#/movies';
  const u = userEvent.setup();
  render(<App />);
  await u.click(await screen.findByRole('link', { name: /Zoomed/ }));
  expect(start).toHaveBeenCalledTimes(1);
  expect(await screen.findByRole('heading', { name: 'Zoomed' })).toBeInTheDocument();
  expect(screen.getByRole('main')).toHaveAttribute('data-nav', 'none');
  delete (document as { startViewTransition?: unknown }).startViewTransition;
});

test('shows a clear message when the browser blocks storage', async () => {
  const dbm = await import('./db/db');
  vi.spyOn(dbm, 'openDb').mockResolvedValueOnce({ ok: false, reason: 'blocked' });
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    "This browser isn't letting the journal save. If you're in private browsing, open it in a normal tab.",
  );
});

test('when IndexedDB itself is blocked, the message stays and the app does not go blank', async () => {
  const dbm = await import('./db/db');
  vi.spyOn(dbm, 'openDb').mockResolvedValue({ ok: false, reason: 'blocked' });
  vi.spyOn(dbm.db.movies, 'toArray').mockRejectedValue(new Error('blocked'));
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent("This browser isn't letting the journal save");
  await new Promise((r) => setTimeout(r, 300));
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Movies' })).toBeInTheDocument();
});
