import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FROM_HOME } from '../lib/backTo';
import { useMovies } from '../db/movies';
import { useSeries } from '../db/series';
import { useEntries } from '../db/diary';
import { monthsOf, yearDays, type DayItem } from '../lib/home';
import { formatDate, parseLocal } from '../lib/dates';
import { useBlobUrl } from '../db/blobs';

const longDay = (day: string) => parseLocal(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const hrefOf = (it: DayItem) => (it.kind === 'movie' ? `/movies/${it.id}` : it.kind === 'series' ? `/series/${it.id}` : `/diary/${it.id}`);

const KIND = { movie: 'Movie', series: 'Series', diary: 'Diary' } as const;

function DayLink({ item }: { item: DayItem }) {
  const url = useBlobUrl(item.posterId);
  const sub = [KIND[item.kind], item.place?.trim()].filter(Boolean).join(' · ');
  return (
    <li>
      <Link to={hrefOf(item)} state={FROM_HOME} className={`day-row ${item.kind}`}>
        {url ? <img className="day-thumb" src={url} alt="" /> : <span className="day-thumb" aria-hidden="true" />}
        <span className="day-text">
          <span className="day-title">{item.title}</span>
          <span className="day-sub">{sub}</span>
        </span>
      </Link>
    </li>
  );
}

/** Her year as dots: one per day, lit when she watched or wrote something. */
export default function YearDots({ year, today }: { year: number; today: string }) {
  const movies = useMovies();
  const series = useSeries();
  const entries = useEntries();
  const [open, setOpen] = useState<string | null>(null);
  if (!movies || !series || !entries) return null;

  const days = yearDays(year, movies, series, entries);
  if (days.size === 0) return null;
  const chosen = open ? days.get(open) : undefined;

  return (
    <section aria-labelledby="h-dots" className="home-block year-dots">
      <h2 id="h-dots">{year} in dots</h2>
      <p className="sub">{days.size === 1 ? '1 day with a story' : `${days.size} days with a story`}</p>
      <div className="dots-grid">
        {monthsOf(year).map((m) => (
          <div className="dots-row" key={m.key}>
            <span className="dots-month" aria-hidden="true">{m.label}</span>
            <span className="dots-days">
              {m.days.map((day) => {
                const story = days.get(day);
                const cls = ['dot', story?.kind ?? 'empty', story?.mood ? `mood-${story.mood}` : '', day > today ? 'future' : '', day === today ? 'today' : ''].filter(Boolean).join(' ');
                return story ? (
                  <button
                    key={day}
                    type="button"
                    className={cls}
                    aria-pressed={open === day}
                    aria-label={`${longDay(day)}: ${story.items.map((i) => i.title).join(', ')}`}
                    onClick={() => setOpen(open === day ? null : day)}
                  />
                ) : (
                  <span key={day} className={cls} aria-hidden="true" />
                );
              })}
            </span>
          </div>
        ))}
      </div>
      <div role="status" className="dots-detail">
        {open && chosen && (
          <>
            <p className="dots-date">{formatDate(open)}</p>
            <ul className="day-list">
              {chosen.items.map((it) => <DayLink key={`${it.kind}-${it.id}`} item={it} />)}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
