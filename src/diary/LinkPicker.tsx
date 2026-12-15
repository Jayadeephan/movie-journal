import { useState } from 'react';
import { useMovies } from '../db/movies';
import { useSeries } from '../db/series';
import { formatDate } from '../lib/dates';
import { seasonLabel } from '../lib/series';

export interface Link {
  movieId?: string;
  seriesId?: string;
}

interface Option {
  key: string;
  link: Link;
  title: string;
  detail: string;
  kind: 'Movie' | 'Series';
  date: string;
}

/** Movies and series in one newest-first list. */
export default function LinkPicker({ onPick, onClose }: { onPick(link: Link): void; onClose(): void }) {
  const movies = useMovies() ?? [];
  const series = useSeries() ?? [];
  const [q, setQ] = useState('');
  const options: Option[] = [
    ...movies.map((m) => ({ key: `m${m.id}`, link: { movieId: m.id }, title: m.title, detail: formatDate(m.watchedOn), kind: 'Movie' as const, date: m.watchedOn })),
    ...series.map((s) => ({
      key: `s${s.id}`, link: { seriesId: s.id }, title: [s.title, seasonLabel(s)].filter(Boolean).join(' · '),
      detail: formatDate(s.finishedOn ?? s.startedOn), kind: 'Series' as const, date: s.finishedOn ?? s.startedOn,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const shown = options.filter((o) => o.title.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="picker">
      <div className="field">
        <label htmlFor="mp-q" className="label">Search your movies and series</label>
        <input id="mp-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </div>
      {options.length === 0 ? (
        <p className="sub">Log a movie or series first, then you can link entries to it.</p>
      ) : (
        <ul className="results">
          {shown.map((o) => (
            <li key={o.key}>
              <button type="button" className="result" onClick={() => onPick(o.link)}>
                <span>{o.title}<span className="sub"> · {o.kind} · {o.detail}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
    </div>
  );
}
