import { useState } from 'react';
import { useSync } from '../sync/SyncProvider';

function lastLine(lastSync?: string): string {
  if (!lastSync) return 'Synced just now';
  const t = new Date(lastSync);
  if (Date.now() - t.getTime() < 60_000) return 'Synced just now';
  return `Last synced ${t.toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\//g, '-')}`;
}

export default function SyncCard() {
  const s = useSync();
  const [leaving, setLeaving] = useState(false);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  if (s.state === 'unconfigured') {
    return (
      <section className="card">
        <h2>Sync with Google Drive</h2>
        <p className="sub">Sync isn't set up on this copy of the app yet.</p>
      </section>
    );
  }

  if (s.state === 'off') {
    return (
      <section className="card">
        <h2>Sync with Google Drive</h2>
        <p className="sub">Keep this journal the same on every device, through a hidden folder in your own Google Drive. Only this app can see it.</p>
        <button type="button" className="btn" onClick={() => void s.signIn()}>Sign in with Google</button>
        {s.error && <p role="alert" className="error">{s.error}</p>}
        {note && <p role="status">{note}</p>}
      </section>
    );
  }

  const status =
    s.state === 'syncing' && s.progress
      ? `${s.progress.dir === 'up' ? 'Uploading' : 'Downloading'} pictures ${s.progress.done} of ${s.progress.total}…`
    : s.state === 'syncing' ? 'Syncing…'
    : s.state === 'error' ? "Couldn't sync. Will try again."
    : s.state === 'needs-tap' ? 'Google needs a tap to carry on syncing.'
    : lastLine(s.lastSync);

  const leave = async (removeLocal: boolean) => {
    setLeaving(false);
    await s.signOut(removeLocal);
    setNote(removeLocal ? 'Signed out and removed the journal from this device.' : 'Signed out. The journal stays on this device.');
  };

  const deleteCopy = async () => {
    setNote('');
    setErr('');
    if (!window.confirm(`Delete the journal copy in ${s.email}'s Drive? This device keeps its journal.`)) return;
    try {
      await s.deleteDriveCopy();
      setNote('Deleted the copy in your Drive.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <section className="card">
      <h2>Sync with Google Drive</h2>
      <p className="sync-account">Signed in as <strong>{s.email}</strong></p>
      <p role="status" className={`sync-status ${s.state}`}>{status}</p>
      {s.state === 'error' && s.error && <p className="sub">{s.error}</p>}
      {leaving ? (
        <div className="sync-leave">
          <p>Sign out of {s.email}?</p>
          <div className="actions">
            <button type="button" className="btn ghost" onClick={() => void leave(false)}>Keep the journal on this device</button>
            <button type="button" className="btn danger" onClick={() => void leave(true)}>Remove it from this device</button>
            <button type="button" className="btn ghost" onClick={() => setLeaving(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="actions">
          {s.state === 'needs-tap' ? (
            <button type="button" className="btn" onClick={() => void s.signIn()}>Tap to sync</button>
          ) : (
            <button type="button" className="btn" disabled={s.state === 'syncing'} onClick={() => void s.syncNow()}>Sync now</button>
          )}
          <button type="button" className="btn ghost" onClick={() => setLeaving(true)}>Sign out</button>
          <button type="button" className="btn danger" onClick={() => void deleteCopy()}>Delete my Drive copy</button>
        </div>
      )}
      {note && <p>{note}</p>}
      {err && <p role="alert" className="error">{err}</p>}
    </section>
  );
}
