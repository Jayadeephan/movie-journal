import { useEffect, useRef, useState } from 'react';
import { hasTmdb, searchMovies, type TmdbResult } from '../lib/tmdb';

type Search = (q: string, signal?: AbortSignal) => Promise<TmdbResult[]>;

interface Props {
  value: string;
  onType(v: string): void;
  onPick(r: TmdbResult): void;
  search?: Search;
  listLabel?: string;
  placeholder?: string;
}

/** Title input with search-as-you-type. Search failures are silent: she can always save the plain title. */
export default function TitleSearch({ value, onType, onPick, search = searchMovies, listLabel = 'Matching movies', placeholder }: Props) {
  const [results, setResults] = useState<TmdbResult[]>([]);
  const [open, setOpen] = useState(false);
  const typed = useRef(false);

  useEffect(() => {
    if (!typed.current || !hasTmdb()) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      search(value, ctrl.signal)
        .then((r) => {
          setResults(r);
          setOpen(r.length > 0);
        })
        .catch(() => setResults([]));
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value, search]);

  return (
    <div className="field">
      <label htmlFor="mf-title" className="label">Title</label>
      <input
        id="mf-title"
        className="input search-input"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => {
          typed.current = true;
          onType(e.target.value);
        }}
      />
      {open && (
        <ul className="results" aria-label={listLabel}>
          {results.map((r) => (
            <li key={r.tmdbId}>
              <button
                type="button"
                className="result"
                onClick={() => {
                  typed.current = false;
                  setOpen(false);
                  onPick(r);
                }}
              >
                {r.posterPath ? (
                  <img src={`https://image.tmdb.org/t/p/w92${r.posterPath}`} alt="" width="40" height="60" loading="lazy" />
                ) : (
                  <span className="result-blank" aria-hidden="true" />
                )}
                <span>
                  {r.title}
                  {r.year ? <span className="sub"> ({r.year})</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
