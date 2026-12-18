import Dexie from 'dexie';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { db } from '../db/db';
import { clearSession, clientId, loadSession, requestToken, saveSession, tokenValid, type Session } from './auth';
import { AuthLapsed, driveApi } from './drive';
import { deleteRemote, syncOnce, type SyncProgress } from './engine';

export type SyncState = 'off' | 'unconfigured' | 'needs-tap' | 'syncing' | 'synced' | 'error';

interface Sync {
  state: SyncState;
  email?: string;
  lastSync?: string;
  error?: string;
  /** While pictures are moving: how far along. */
  progress?: SyncProgress;
  /** From a tap only: may open Google's sign-in popup. */
  signIn(): Promise<void>;
  syncNow(): Promise<void>;
  signOut(removeLocal: boolean): Promise<void>;
  deleteDriveCopy(): Promise<void>;
}

const Ctx = createContext<Sync | null>(null);

export function useSync(): Sync {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSync needs a SyncProvider');
  return s;
}

const initial = (s: Session | null): SyncState => (!clientId() ? 'unconfigured' : !s ? 'off' : tokenValid(s) ? 'syncing' : 'needs-tap');

/** Keeps this device and the signed-in Google Drive in step, quietly, while the token lasts. */
export function SyncProvider({ children, delay = 4000 }: { children: ReactNode; delay?: number }) {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [state, setState] = useState<SyncState>(() => initial(loadSession()));
  const [error, setError] = useState<string>();
  const [progress, setProgress] = useState<SyncProgress>();
  const running = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const store = (s: Session | null) => {
    if (s) saveSession(s);
    else clearSession();
    setSession(s);
  };

  const run = useCallback(async (): Promise<void> => {
    if (!clientId()) return setState('unconfigured');
    if (running.current) {
      again.current = true;
      return;
    }
    const s = loadSession();
    if (!s) return setState('off');
    if (!tokenValid(s)) return setState('needs-tap');
    running.current = true;
    setState('syncing');
    try {
      await syncOnce(driveApi(s.token!), setProgress);
      store({ ...s, lastSync: new Date().toISOString() });
      setError(undefined);
      setState('synced');
    } catch (e) {
      if (e instanceof AuthLapsed) {
        store({ email: s.email, lastSync: s.lastSync });
        setState('needs-tap');
      } else {
        setError(e instanceof Error ? e.message : String(e));
        setState('error');
      }
    } finally {
      running.current = false;
      setProgress(undefined);
      if (again.current) {
        again.current = false;
        void run();
      }
    }
  }, []);

  useEffect(() => {
    void run();
    const soon = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void run(), delay);
    };
    const now = () => void run();
    const visible = () => document.visibilityState === 'visible' && void run();
    Dexie.on('storagemutated', soon);
    window.addEventListener('online', now);
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearTimeout(timer.current);
      Dexie.on('storagemutated').unsubscribe(soon);
      window.removeEventListener('online', now);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [run, delay]);

  const signIn = useCallback(async () => {
    const old = loadSession();
    setError(undefined);
    try {
      const t = await requestToken(old?.email || undefined);
      store({ email: t.email, token: t.token, expiresAt: t.expiresAt, lastSync: old?.email === t.email ? old.lastSync : undefined });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setState(old ? 'needs-tap' : 'off');
      return;
    }
    await run();
  }, [run]);

  const signOut = useCallback(async (removeLocal: boolean) => {
    store(null);
    setState('off');
    if (removeLocal) {
      await db.transaction('rw', [db.movies, db.diary, db.series, db.boards, db.boardItems, db.watchlist, db.blobs], async () => {
        await Promise.all([db.movies.clear(), db.diary.clear(), db.series.clear(), db.boards.clear(), db.boardItems.clear(), db.watchlist.clear(), db.blobs.clear()]);
      });
    }
  }, []);

  const deleteDriveCopy = useCallback(async () => {
    let s = loadSession();
    if (!s) return;
    if (!tokenValid(s)) {
      const t = await requestToken(s.email);
      s = { ...s, token: t.token, expiresAt: t.expiresAt };
      store(s);
    }
    await deleteRemote(driveApi(s.token!));
  }, []);

  const value = useMemo<Sync>(
    () => ({ state, email: session?.email, lastSync: session?.lastSync, error, progress, signIn, syncNow: run, signOut, deleteDriveCopy }),
    [state, session, error, progress, signIn, run, signOut, deleteDriveCopy],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** A small button in the top bar when Google needs a tap to carry on syncing. */
export function SyncPill() {
  const { state, signIn } = useSync();
  if (state !== 'needs-tap') return null;
  return (
    <button type="button" className="sync-pill" onClick={() => void signIn()}>
      Tap to sync
    </button>
  );
}
