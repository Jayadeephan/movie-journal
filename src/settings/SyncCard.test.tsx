import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resetDb } from '../test/resetDb';
import { movie } from '../test/fixtures';
import { db } from '../db/db';
import { putBlob } from '../db/blobs';
import * as auth from '../sync/auth';
import * as engine from '../sync/engine';
import { SyncProvider } from '../sync/SyncProvider';
import SyncCard from './SyncCard';

vi.mock('../sync/auth', async (orig) => ({
  ...(await orig<typeof import('../sync/auth')>()),
  clientId: vi.fn(() => 'client-123'),
  requestToken: vi.fn(async () => ({ token: 'fresh', expiresAt: Date.now() + 3_600_000, email: 'me@example.com' })),
}));
vi.mock('../sync/engine', () => ({
  syncOnce: vi.fn(async () => ({ pulled: 0, pushed: false, blobsUp: 0, blobsDown: 0 })),
  deleteRemote: vi.fn(async () => {}),
}));

const ui = () => render(<SyncProvider delay={40}><SyncCard /></SyncProvider>);
const signedIn = () => auth.saveSession({ email: 'me@example.com', token: 'tok', expiresAt: Date.now() + 3_600_000 });

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
  vi.mocked(auth.clientId).mockReturnValue('client-123');
  vi.mocked(engine.deleteRemote).mockClear();
});
afterEach(() => vi.restoreAllMocks());

test('says when sync is not set up', () => {
  vi.mocked(auth.clientId).mockReturnValue('');
  ui();
  expect(screen.getByRole('heading', { name: 'Sync with Google Drive' })).toBeInTheDocument();
  expect(screen.getByText("Sync isn't set up on this copy of the app yet.")).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Sign in with Google' })).not.toBeInTheDocument();
});

test('signing in shows the account and the sync', async () => {
  ui();
  await userEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
  expect(await screen.findByText('me@example.com')).toBeInTheDocument();
  expect(await screen.findByText('Synced just now')).toBeInTheDocument();
  expect(auth.requestToken).toHaveBeenCalledWith(undefined);
});

test('sign out can remove the journal from this device', async () => {
  signedIn();
  await db.movies.add(movie({ watchedOn: '2026-01-01' }));
  await putBlob(new Blob(['x'], { type: 'image/png' }));
  ui();
  await screen.findByText('Synced just now');
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await userEvent.click(screen.getByRole('button', { name: 'Remove it from this device' }));
  await waitFor(async () => expect(await db.movies.count()).toBe(0));
  expect(await db.blobs.count()).toBe(0);
  expect(auth.loadSession()).toBeNull();
  expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
});

test('sign out can keep the journal on this device', async () => {
  signedIn();
  await db.movies.add(movie({ watchedOn: '2026-01-01' }));
  ui();
  await screen.findByText('Synced just now');
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await userEvent.click(screen.getByRole('button', { name: 'Keep the journal on this device' }));
  expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
  expect(await db.movies.count()).toBe(1);
  expect(auth.loadSession()).toBeNull();
});

test('deleting the Drive copy asks first', async () => {
  signedIn();
  ui();
  await screen.findByText('Synced just now');
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  await userEvent.click(screen.getByRole('button', { name: 'Delete my Drive copy' }));
  expect(confirm).toHaveBeenCalledWith("Delete the journal copy in me@example.com's Drive? This device keeps its journal.");
  expect(engine.deleteRemote).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Delete my Drive copy' }));
  await waitFor(() => expect(engine.deleteRemote).toHaveBeenCalledTimes(1));
  expect(await screen.findByText('Deleted the copy in your Drive.')).toBeInTheDocument();
});

test('a failed sync says so', async () => {
  vi.mocked(engine.syncOnce).mockRejectedValueOnce(new Error('Drive said 500'));
  signedIn();
  ui();
  expect(await screen.findByText("Couldn't sync. Will try again.")).toBeInTheDocument();
});

test('shows picture progress while syncing', async () => {
  signedIn();
  let finish!: () => void;
  vi.mocked(engine.syncOnce).mockImplementationOnce(async (_d, onProgress) => {
    onProgress?.({ dir: 'up', done: 34, total: 100 });
    await new Promise<void>((r) => { finish = r; });
    return { pulled: 0, pushed: false, blobsUp: 100, blobsDown: 0 };
  });
  ui();
  expect(await screen.findByText('Uploading pictures 34 of 100…')).toBeInTheDocument();
  finish();
  expect(await screen.findByText('Synced just now')).toBeInTheDocument();
});
