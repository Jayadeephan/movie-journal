import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { resetDb } from '../test/resetDb';
import { hasPin } from '../lib/pin';
import { addMovie } from '../db/movies';
import { addSeries } from '../db/series';
import SettingsScreen from './SettingsScreen';

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
});

const ui = () => render(<MemoryRouter><SettingsScreen /></MemoryRouter>);

test('restoring a bad file shows why, in plain words', async () => {
  const u = userEvent.setup();
  ui();
  await u.upload(screen.getByLabelText('Restore from a file'), new File(['nope'], 'x.json', { type: 'application/json' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("This isn't a journal backup file");
});

test('setting a PIN needs the same digits twice', async () => {
  const u = userEvent.setup();
  ui();
  await u.click(screen.getByRole('button', { name: 'Set a PIN' }));
  await u.type(screen.getByLabelText('New PIN'), '2580');
  await u.type(screen.getByLabelText('Type it again'), '2581');
  await u.click(screen.getByRole('button', { name: 'Save PIN' }));
  expect(await screen.findByText("Those PINs don't match")).toBeInTheDocument();
  expect(hasPin()).toBe(false);
  await u.clear(screen.getByLabelText('Type it again'));
  await u.type(screen.getByLabelText('Type it again'), '2580');
  await u.click(screen.getByRole('button', { name: 'Save PIN' }));
  expect(await screen.findByRole('button', { name: 'Turn off PIN' })).toBeInTheDocument();
  expect(hasPin()).toBe(true);
});

test('About credits TMDB and explains privacy honestly', () => {
  ui();
  expect(screen.getByText('This product uses the TMDB API but is not endorsed or certified by TMDB.')).toBeInTheDocument();
  expect(screen.getByText(/It isn't encrypted/)).toBeInTheDocument();
});

test('if the backup cannot be made she is told', async () => {
  const { db } = await import('../db/db');
  const u = userEvent.setup();
  ui();
  // Let the Posters card finish its own read first, so only the backup fails.
  await screen.findByText('Every entry has a poster.');
  const spy = vi.spyOn(db.movies, 'toArray').mockRejectedValueOnce(new Error('blocked'));
  await u.click(screen.getByRole('button', { name: 'Back up to a file' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't make the backup. Please try again.");
  spy.mockRestore();
});

test('uses the share sheet when the device can share files (iPhone home-screen app)', async () => {
  const share = vi.fn(async () => {});
  Object.assign(navigator, { canShare: () => true, share });
  const u = userEvent.setup();
  ui();
  await u.click(screen.getByRole('button', { name: 'Back up to a file' }));
  await vi.waitFor(() => expect(share).toHaveBeenCalled());
  const arg = (share.mock.calls[0] as unknown as [{ files: File[] }])[0];
  expect(arg.files[0].name).toMatch(/^movie-journal-backup-\d{4}-\d{2}-\d{2}\.json$/);
  Object.assign(navigator, { canShare: undefined, share: undefined });
});

test('her name is remembered for the greeting', async () => {
  const { getName } = await import('../lib/profile');
  const u = userEvent.setup();
  ui();
  await u.type(screen.getByLabelText('Your name'), 'Janani');
  expect(getName()).toBe('Janani');
});

test('shows how many lack posters and links to the finder', async () => {
  await addMovie({ title: 'Trap', watchedOn: '2026-12-14', venue: 'streaming', place: 'Netflix' });
  await addMovie({ title: 'Has one', watchedOn: '2026-12-13', venue: 'theatre', place: 'INOX', posterId: 'b1' });
  await addSeries({ title: 'Panchayat', season: 3, place: 'Prime Video', startedOn: '2026-12-01', status: 'watching' });
  ui();
  const card = (await screen.findByRole('heading', { level: 2, name: 'Posters' })).closest('section')!;
  expect(await within(card).findByText('2 without posters')).toBeInTheDocument();
  expect(within(card).getByRole('link', { name: 'Find posters' })).toHaveAttribute('href', '/posters');
});

test('the posters card says so when every entry has one', async () => {
  await addMovie({ title: 'Has one', watchedOn: '2026-12-13', venue: 'theatre', place: 'INOX', posterId: 'b1' });
  ui();
  const card = (await screen.findByRole('heading', { level: 2, name: 'Posters' })).closest('section')!;
  expect(await within(card).findByText('Every entry has a poster.')).toBeInTheDocument();
  expect(within(card).queryByRole('link', { name: 'Find posters' })).not.toBeInTheDocument();
});
