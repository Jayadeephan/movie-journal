import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resetDb } from '../test/resetDb';
import { movie } from '../test/fixtures';
import { db } from '../db/db';
import * as auth from './auth';
import * as engine from './engine';
import { AuthLapsed } from './drive';
import { SyncProvider, SyncPill, useSync } from './SyncProvider';

vi.mock('./auth', async (orig) => ({
  ...(await orig<typeof import('./auth')>()),
  clientId: vi.fn(() => 'client-123'),
  requestToken: vi.fn(async () => ({ token: 'fresh', expiresAt: Date.now() + 3_600_000, email: 'me@example.com' })),
}));
vi.mock('./engine', () => ({
  syncOnce: vi.fn(async () => ({ pulled: 0, pushed: false, blobsUp: 0, blobsDown: 0 })),
  deleteRemote: vi.fn(async () => {}),
}));

function Probe() {
  const s = useSync();
  return <p data-testid="state">{s.state}</p>;
}

const ui = () => render(<SyncProvider delay={40}><Probe /><SyncPill /></SyncProvider>);
const state = () => screen.getByTestId('state').textContent;
const signedIn = (expiresIn = 3_600_000) => auth.saveSession({ email: 'me@example.com', token: 'tok', expiresAt: Date.now() + expiresIn });

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
  vi.mocked(engine.syncOnce).mockClear();
  vi.mocked(auth.requestToken).mockClear();
  vi.mocked(auth.clientId).mockReturnValue('client-123');
});

test('without a client id sync is not set up', () => {
  vi.mocked(auth.clientId).mockReturnValue('');
  signedIn();
  ui();
  expect(state()).toBe('unconfigured');
  expect(engine.syncOnce).not.toHaveBeenCalled();
});

test('signed out does nothing', async () => {
  ui();
  expect(state()).toBe('off');
  await new Promise((r) => setTimeout(r, 80));
  expect(engine.syncOnce).not.toHaveBeenCalled();
});

test('signed in syncs when the app opens', async () => {
  signedIn();
  ui();
  await waitFor(() => expect(state()).toBe('synced'));
  expect(engine.syncOnce).toHaveBeenCalledTimes(1);
  expect(auth.loadSession()!.lastSync).toBeTruthy();
});

test('a change syncs once after the pause, not before', async () => {
  signedIn();
  ui();
  await waitFor(() => expect(state()).toBe('synced'));
  vi.mocked(engine.syncOnce).mockClear();
  await act(async () => {
    await db.movies.add(movie({ watchedOn: '2026-01-01' }));
    await db.movies.add(movie({ watchedOn: '2026-01-02' }));
  });
  expect(engine.syncOnce).not.toHaveBeenCalled();
  await waitFor(() => expect(engine.syncOnce).toHaveBeenCalledTimes(1));
  await new Promise((r) => setTimeout(r, 100));
  expect(engine.syncOnce).toHaveBeenCalledTimes(1);
});

test('a lapsed sign-in waits for a tap and never opens Google by itself', async () => {
  signedIn(-1000);
  ui();
  await waitFor(() => expect(state()).toBe('needs-tap'));
  expect(engine.syncOnce).not.toHaveBeenCalled();
  expect(auth.requestToken).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Tap to sync' }));
  await waitFor(() => expect(state()).toBe('synced'));
  expect(auth.requestToken).toHaveBeenCalledWith('me@example.com');
  expect(screen.queryByRole('button', { name: 'Tap to sync' })).not.toBeInTheDocument();
});

test('Drive refusing the sign-in asks for a tap', async () => {
  vi.mocked(engine.syncOnce).mockRejectedValueOnce(new AuthLapsed());
  signedIn();
  ui();
  await waitFor(() => expect(state()).toBe('needs-tap'));
  expect(auth.loadSession()!.token).toBeUndefined();
});

test('other failures show an error and try again on the next change', async () => {
  vi.mocked(engine.syncOnce).mockRejectedValueOnce(new Error('Drive said 500'));
  signedIn();
  ui();
  await waitFor(() => expect(state()).toBe('error'));
  await act(async () => { await db.movies.add(movie({ watchedOn: '2026-01-01' })); });
  await waitFor(() => expect(state()).toBe('synced'));
});

test('changes during a sync lead to exactly one more sync', async () => {
  let release!: () => void;
  vi.mocked(engine.syncOnce).mockImplementationOnce(() => new Promise((r) => { release = () => r({ pulled: 0, pushed: true, blobsUp: 0, blobsDown: 0 }); }));
  signedIn();
  ui();
  await waitFor(() => expect(state()).toBe('syncing'));
  await act(async () => {
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('online'));
  });
  release();
  await waitFor(() => expect(engine.syncOnce).toHaveBeenCalledTimes(2));
  await new Promise((r) => setTimeout(r, 100));
  expect(engine.syncOnce).toHaveBeenCalledTimes(2);
});
