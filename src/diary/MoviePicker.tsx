import { useState } from 'react';
import { useMovies } from '../db/movies';
import { byNewest } from '../lib/order';
import { formatDate } from '../lib/dates';

export default function MoviePicker({ onPick, onClose }: { onPick(id: string): void; onClose(): void }) {
  const movies = useMovies() ?? [];
  const [q, setQ] = useState('');
  const shown = [...movies]
    .sort(byNewest)
    .filter((m) => m.title.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="picker">
      <div className="field">
        <label htmlFor="mp-q" className="label">Search your movies</label>
        <input id="mp-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </div>
      {movies.length === 0 ? (
        <p className="sub">Log a movie first, then you can link entries to it.</p>
      ) : (
        <ul className="results">
          {shown.map((m) => (
            <li key={m.id}>
              <button type="button" className="result" onClick={() => onPick(m.id)}>
                <span>{m.title}<span className="sub"> · {formatDate(m.watchedOn)}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
    </div>
  );
}
