import { useState } from 'react';
import { exportAll, importAll } from '../lib/backup';
import { clearPin, hasPin, setPin } from '../lib/pin';
import { todayLocal } from '../lib/dates';
import { getName, setName } from '../lib/profile';
import { Link } from 'react-router-dom';
import { useMovies } from '../db/movies';
import { useSeries } from '../db/series';
import { posterQueue } from '../lib/posters';
import SyncCard from './SyncCard';

function Backup() {
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function download() {
    setMsg('');
    setErr('');
    let file: File;
    try {
      const name = `movie-journal-backup-${todayLocal()}.json`;
      file = new File([await exportAll()], name, { type: 'application/json' });
    } catch {
      setErr("Couldn't make the backup. Please try again.");
      return;
    }
    // On iPhone/iPad home-screen apps a plain download link is unreliable; the share sheet lets her save to Files or Drive.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Journal backup' });
      } catch (e) {
        if ((e as Error)?.name !== 'AbortError') setErr("Couldn't share the backup. Please try again.");
      }
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function restore(file?: File) {
    if (!file) return;
    setMsg('');
    setErr('');
    try {
      const r = await importAll(file);
      const movies = `${r.movies} ${r.movies === 1 ? 'movie' : 'movies'}`;
      const seasons = `${r.series} ${r.series === 1 ? 'season' : 'seasons'}`;
      const entries = `${r.entries} diary ${r.entries === 1 ? 'entry' : 'entries'}`;
      const pieces = `${r.boardItems} vision board ${r.boardItems === 1 ? 'piece' : 'pieces'}`;
      setMsg(r.boardItems > 0 ? `Restored ${movies}, ${seasons}, ${entries} and ${pieces}.` : `Restored ${movies}, ${seasons} and ${entries}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <section className="card">
      <h2>Backup</h2>
      <p className="sub">Save everything (movies, diary, photos) to one file you can keep somewhere safe.</p>
      <div className="actions">
        <button type="button" className="btn" onClick={download}>Back up to a file</button>
        <label className="btn ghost file-btn">
          Restore from a file
          <input type="file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </div>
      {msg && <p role="status">{msg}</p>}
      {err && <p role="alert" className="error">{err}</p>}
    </section>
  );
}

function Pin() {
  const [on, setOn] = useState(hasPin);
  const [editing, setEditing] = useState(false);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [err, setErr] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (a !== b) return setErr("Those PINs don't match");
    try {
      await setPin(a);
      setOn(true);
      setEditing(false);
      setA('');
      setB('');
      setErr('');
    } catch (x) {
      setErr(x instanceof Error ? x.message : String(x));
    }
  }

  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);

  return (
    <section className="card">
      <h2>PIN lock</h2>
      <p className="sub">Asks for a PIN when the app opens. It's a simple lock against someone casually scrolling your phone, not encryption.</p>
      {editing ? (
        <form className="form" onSubmit={save}>
          <div className="field">
            <label htmlFor="pin-a" className="label">New PIN</label>
            <input id="pin-a" className="input" type="password" inputMode="numeric" value={a} onChange={(e) => setA(digits(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="pin-b" className="label">Type it again</label>
            <input id="pin-b" className="input" type="password" inputMode="numeric" value={b} onChange={(e) => setB(digits(e.target.value))} />
          </div>
          {err && <p className="error">{err}</p>}
          <div className="actions">
            <button type="submit" className="btn" disabled={a.length < 4}>Save PIN</button>
            <button type="button" className="btn ghost" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : on ? (
        <div className="actions">
          <button type="button" className="btn ghost" onClick={() => setEditing(true)}>Change PIN</button>
          <button type="button" className="btn danger" onClick={() => { clearPin(); setOn(false); }}>Turn off PIN</button>
        </div>
      ) : (
        <button type="button" className="btn ghost" onClick={() => setEditing(true)}>Set a PIN</button>
      )}
    </section>
  );
}

function Name() {
  const [name, setValue] = useState(getName);
  return (
    <section className="card">
      <h2>You</h2>
      <div className="field">
        <label htmlFor="st-name" className="label">Your name</label>
        <input
          id="st-name"
          className="input"
          value={name}
          autoComplete="given-name"
          placeholder="For the greeting on Home"
          onChange={(e) => {
            setValue(e.target.value);
            setName(e.target.value);
          }}
        />
      </div>
    </section>
  );
}

function Posters() {
  const movies = useMovies();
  const series = useSeries();
  if (!movies || !series) return null;
  const n = posterQueue(movies, series).length;
  return (
    <section className="card">
      <h2>Posters</h2>
      {n === 0 ? (
        <p className="sub">Every entry has a poster.</p>
      ) : (
        <>
          <p className="sub">{n === 1 ? '1 without a poster' : `${n} without posters`}</p>
          <div className="actions">
            <Link to="/posters" className="btn">Find posters</Link>
          </div>
        </>
      )}
    </section>
  );
}

export default function SettingsScreen() {
  return (
    <section className="screen narrow">
      <h1>Settings</h1>
      <Name />
      <SyncCard />
      <Backup />
      <Posters />
      <Pin />
      <section className="card">
        <h2>About</h2>
        <p>
          Your journal lives on your own devices (and, once sync is on, in a hidden folder in your own Google Drive).
          Nobody else has a copy. It isn't encrypted, and the PIN is a simple lock against someone casually scrolling your phone.
        </p>
        <p className="sub">
          Movie titles and posters come from <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">TMDB</a>.
          Only the title you type is sent to look it up.
        </p>
        <p className="sub">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </section>
    </section>
  );
}
