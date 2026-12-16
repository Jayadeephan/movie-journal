import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMovies } from '../db/movies';
import { useSeries } from '../db/series';
import { formatDate } from '../lib/dates';
import { posterQueue, savePoster, type PosterItem } from '../lib/posters';
import { hasTmdb, searchMovies, searchSeries, type TmdbResult } from '../lib/tmdb';

const THUMB = 'https://image.tmdb.org/t/p/w185';
const keyOf = (i: PosterItem) => `${i.kind}:${i.id}`;

type Found = { for: string } & ({ ok: true; results: TmdbResult[] } | { ok: false });

export default function FindPosters() {
  const movies = useMovies();
  const series = useSeries();
  // Entries she skipped or just saved during this visit.
  const [passed, setPassed] = useState<Set<string>>(() => new Set());
  // The name she typed for this entry; n counts searches so the same name can be retried.
  const [query, setQuery] = useState<{ for: string; text: string; n: number } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const loaded = movies !== undefined && series !== undefined;
  const all = loaded ? posterQueue(movies, series) : [];
  const queue = all.filter((i) => !passed.has(keyOf(i)));
  const item = queue[0];
  const itemKey = item ? keyOf(item) : '';
  const kind = item?.kind;
  const text = item ? (query?.for === itemKey ? query.text : item.title) : '';
  const attempt = item && query?.for === itemKey ? query.n : 0;
  const searchKey = `${itemKey}|${text}|${attempt}`;
  const canSearch = hasTmdb();

  useEffect(() => {
    if (!itemKey || !canSearch) return;
    const ctrl = new AbortController();
    const key = `${itemKey}|${text}|${attempt}`;
    (kind === 'series' ? searchSeries : searchMovies)(text, ctrl.signal)
      .then((rs) => {
        if (!ctrl.signal.aborted) setFound({ for: key, ok: true, results: rs.filter((r) => r.posterPath).slice(0, 6) });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFound({ for: key, ok: false });
      });
    return () => ctrl.abort();
  }, [itemKey, kind, text, attempt, canSearch]);

  function pass(key: string) {
    setPassed((p) => new Set(p).add(key));
  }

  async function pick(r: TmdbResult) {
    if (!item || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setFailedFor(null);
    const key = keyOf(item);
    try {
      await savePoster(item, r);
      pass(key);
    } catch {
      setFailedFor(key);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function searchAgain(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    if (value) setQuery((q) => ({ for: itemKey, text: value, n: (q?.for === itemKey ? q.n : 0) + 1 }));
  }

  const doneLink = (
    <Link className="btn ghost" to="/">
      Done for now
    </Link>
  );

  if (!loaded) {
    return (
      <main className="screen posters">
        <h1>Find posters</h1>
      </main>
    );
  }

  if (!canSearch) {
    return (
      <main className="screen posters">
        <h1>Find posters</h1>
        <p className="sub">Poster search isn't available in this copy of the app.</p>
        {doneLink}
      </main>
    );
  }

  if (!item) {
    return (
      <main className="screen posters">
        <h1>Find posters</h1>
        <p className="sub">
          {all.length === 0 ? 'Every movie and series has a poster.' : "That's the end of the list. Skipped ones will be here next time."}
        </p>
        <Link className="btn ghost" to="/">
          Back home
        </Link>
      </main>
    );
  }

  const current = found?.for === searchKey ? found : null;
  const matches = current?.ok ? current.results : [];
  const showBox = editing === itemKey || (current?.ok === true && matches.length === 0);
  const headingId = `poster-item-${item.id}`;

  return (
    <main className="screen posters">
      <div className="posters-head">
        <h1>Find posters</h1>
        <span className="posters-left">{queue.length} left</span>
      </div>

      <section className="posters-item" aria-labelledby={headingId}>
        <h2 id={headingId}>{item.label}</h2>
        <p>{[formatDate(item.date), item.place].filter(Boolean).join(' · ')}</p>
      </section>

      <div className="posters-actions">
        <button type="button" className="btn ghost" disabled={saving} onClick={() => pass(itemKey)}>
          Skip
        </button>
        {!showBox && (
          <button type="button" className="btn ghost" onClick={() => setEditing(itemKey)}>
            Search a different name
          </button>
        )}
      </div>
      {showBox && (
        <form className="posters-search" onSubmit={searchAgain} key={itemKey}>
          <label htmlFor="poster-q" className="label">Name to search</label>
          <input id="poster-q" name="q" className="input" defaultValue={text} autoComplete="off" />
          <button type="submit" className="btn">
            Search
          </button>
        </form>
      )}

      {failedFor === itemKey && (
        <p className="error" role="alert">
          Couldn't get that poster. Try another, or skip.
        </p>
      )}

      {!current && <p className="sub">Searching…</p>}
      {current && !current.ok && (
        <p className="sub">Couldn't search right now. Check the internet and try again.</p>
      )}
      {current?.ok && matches.length === 0 && <p className="sub">No posters found for this name.</p>}

      {matches.length > 0 && (
        <ul className="posters-grid">
          {matches.map((r) => {
            const name = r.year ? `${r.title} (${r.year})` : r.title;
            return (
              <li key={r.tmdbId}>
                <button type="button" aria-label={name} disabled={saving} onClick={() => pick(r)}>
                  <img src={`${THUMB}${r.posterPath}`} alt="" loading="lazy" />
                  <span>{name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="posters-actions">{doneLink}</div>
    </main>
  );
}
