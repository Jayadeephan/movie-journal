import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMovies } from '../db/movies';
import { groupByMonth } from '../lib/group';
import { periodStats, recapLine, yearStats } from '../lib/stats';
import { parseLocal, todayLocal } from '../lib/dates';
import PosterCard from './PosterCard';
import YearStats from './YearStats';
import { EmptyReel } from '../components/Illustrations';
import { posterQueue } from '../lib/posters';

export default function PosterWall() {
  const movies = useMovies();
  const [picked, setPicked] = useState<number | null>(null);
  if (!movies) return null;

  if (movies.length === 0) {
    return (
      <section className="screen empty">
        <EmptyReel />
        <h1>Your movies</h1>
        <p>Every film you watch becomes a poster on this wall. Start with the last one you saw.</p>
        <Link to="/movies/new" className="btn">Add your first movie</Link>
      </section>
    );
  }

  const years = [...new Set(movies.map((m) => Number(m.watchedOn.slice(0, 4))))].sort((a, b) => b - a);
  const thisYear = Number(todayLocal().slice(0, 4));
  const year = picked ?? (years.includes(thisYear) ? thisYear : years[0]);
  const i = years.indexOf(year);
  const inYear = movies.filter((m) => m.watchedOn.startsWith(`${year}-`));
  const months = groupByMonth(inYear);
  const missing = posterQueue(movies, []).length;

  return (
    <section className="screen">
      <div className="wall-head">
        <h1>{year} on screen</h1>
        <div className="year-switch">
          <button type="button" className="icon-btn" aria-label="Previous year" disabled={i === years.length - 1} onClick={() => setPicked(years[i + 1])}>‹</button>
          <button type="button" className="icon-btn" aria-label="Next year" disabled={i <= 0} onClick={() => setPicked(years[i - 1])}>›</button>
        </div>
      </div>
      {missing > 0 && <Link to="/posters" className="find-pill">Find posters for {missing}</Link>}
      <YearStats {...yearStats(movies, year)} />
      {months.map((g) => (
        <section key={g.key} className="month">
          <div className="month-head">
            <h2>{parseLocal(`${g.key}-01`).toLocaleDateString('en-GB', { month: 'long' })}</h2>
            <span className="sub">{recapLine(periodStats(g.items, g.key))}</span>
          </div>
          <div className="wall">
            {g.items.map((m) => <PosterCard key={m.id} movie={m} />)}
          </div>
        </section>
      ))}
      <Link to="/movies/new" className="btn fab" aria-label="Add a movie">
        <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" /></svg>
      </Link>
    </section>
  );
}
