import { Link } from 'react-router-dom';
import { useZoomLink } from '../lib/zoom';
import { useMovies } from '../db/movies';
import { useEntries } from '../db/diary';
import { useSeries } from '../db/series';
import { watchingNow } from '../lib/series';
import SeriesCard from '../series/SeriesCard';
import { useBlobUrl } from '../db/blobs';
import { byNewest } from '../lib/order';
import { monthKey, parseLocal, todayLocal } from '../lib/dates';
import { greeting, monthRecap, onThisDay } from '../lib/memories';
import { getName } from '../lib/profile';
import type { Movie } from '../types';
import TitleCard from '../movies/TitleCard';
import YearStats from '../movies/YearStats';
import { shortDate } from '../movies/PosterCard';
import { EmptyReel } from '../components/Illustrations';
import { boardId, useBoardItems, useBoards } from '../db/boards';
import BoardPage from '../vision/BoardPage';
import TodayReminder from './TodayReminder';
import WrappedBanner from './WrappedBanner';
import YearDots from './YearDots';
import PosterFan from './PosterFan';
import { FROM_HOME } from '../lib/backTo';

function LatestMovie({ movie }: { movie: Movie }) {
  const url = useBlobUrl(movie.posterId);
  const zoom = useZoomLink(`/movies/${movie.id}`, FROM_HOME);
  return (
    <Link to={`/movies/${movie.id}`} state={FROM_HOME} onClick={zoom} className="hero">
      {url && <img className="hero-backdrop" src={url} alt="" aria-hidden="true" />}
      <div className="hero-poster" data-zoom>
        {url ? <img src={url} alt="" /> : <TitleCard title={movie.title} venue={movie.venue} />}
      </div>
      <div className="hero-text">
        <span className="kicker">Last watched</span>
        <span className="hero-title">{movie.title}</span>
        <span className="hero-meta">
          {shortDate(movie.watchedOn)} · <span className={`venue-word ${movie.venue}`}>{movie.place}</span>
        </span>
      </div>
    </Link>
  );
}

const yearsAgo = (n: number) => (n === 1 ? '1 year ago' : `${n} years ago`);

export default function Home() {
  const movies = useMovies();
  const entries = useEntries();
  const series = useSeries();
  const today = todayLocal();
  const name = getName();
  const hello = name ? `${greeting()}, ${name}` : greeting();
  const dateLine = parseLocal(today).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const monthName = parseLocal(today).toLocaleDateString('en-GB', { month: 'long' });

  const newest = movies ? [...movies].sort(byNewest) : [];
  const latest = newest[0];
  const memories = movies && entries ? onThisDay(movies, entries, today, series ?? []) : [];
  const watching = series ? watchingNow(series) : [];
  const recap = movies ? monthRecap(movies, monthKey(today)) : null;
  const year = Number(today.slice(0, 4));
  const board = useBoards()?.find((b) => b.year === year);
  const boardItems = useBoardItems(boardId(year)) ?? [];

  return (
    <section className="screen home">
      <header className="home-head">
        <p className="kicker">{dateLine}</p>
        <h1>{hello}</h1>
      </header>

      <div className="home-top">
        <TodayReminder year={year} today={today} />
        <WrappedBanner today={today} />
      </div>

      <div className="quick">
        <Link to="/movies/new" className="quick-btn movie">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 0 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z" /><path d="M14 5v14" strokeDasharray="2 2" /></svg>
          Log a movie
        </Link>
        <Link to="/diary/new" className="quick-btn diary">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 20l4-1 11-11-3-3L5 16z" /><path d="M14 7l3 3" /></svg>
          Write today
        </Link>
      </div>

      {movies && (
        <section aria-labelledby="h-latest" className="home-block home-latest">
          <h2 id="h-latest">Latest movie</h2>
          {latest ? (
            <>
              <LatestMovie movie={latest} />
              <PosterFan movies={newest.slice(1, 6)} />
            </>
          ) : (
            <div className="empty-art">
              <EmptyReel />
              <p>Your first film will shine here. Log the last one you saw.</p>
            </div>
          )}
        </section>
      )}

      <YearDots year={year} today={today} />

      {watching.length > 0 && (
        <section aria-labelledby="h-watching" className="home-block home-watching">
          <h2 id="h-watching">Currently watching</h2>
          <ul className="shelf-row">
            {watching.map((s) => (
              <li key={s.id}><SeriesCard series={s} state={FROM_HOME} /></li>
            ))}
          </ul>
        </section>
      )}

      {memories.length > 0 && (
        <section aria-labelledby="h-otd" className="home-block home-memories">
          <h2 id="h-otd">On this day</h2>
          <ul className="memories">
            {memories.map((m) => (
              <li key={`${m.kind}-${m.id}`}>
                <Link to={m.kind === 'movie' ? `/movies/${m.id}` : m.kind === 'series' ? `/series/${m.id}` : `/diary/${m.id}`} state={FROM_HOME} className={`memory ${m.kind}`}>
                  <span className="memory-when">{yearsAgo(m.yearsAgo)}</span>
                  <span className="memory-title">{m.title}</span>
                  <span className="memory-kind">{m.kind === 'movie' ? 'You watched' : m.kind === 'series' ? 'You finished' : 'You wrote'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {recap && recap.films > 0 && (
        <section aria-labelledby="h-month" className="home-block home-month">
          <h2 id="h-month">{monthName} so far</h2>
          <YearStats {...recap} label={`${monthName} in numbers`} />
        </section>
      )}

      <section aria-labelledby="h-vision" className="home-block home-vision">
        <h2 id="h-vision">Vision board</h2>
        {board ? (
          <Link to="/vision" className="vision-teaser has-board" aria-label={`Vision board: your ${year} board`}>
            <span className="mini-spread" aria-hidden="true">
              <BoardPage items={boardItems} page={0} />
              <BoardPage items={boardItems} page={1} />
            </span>
            <span>
              <strong>Your {year} board</strong>
              <span className="sub">The year you want, at a glance.</span>
            </span>
          </Link>
        ) : (
          <Link to="/vision" className="vision-teaser" aria-label={`Vision board: start your ${year} board`}>
            <span className="teaser-tiles" aria-hidden="true"><i /><i /><i /><i /></span>
            <span>
              <strong>Your dreams, on one page</strong>
              <span className="sub">Start your {year} board</span>
            </span>
          </Link>
        )}
      </section>
    </section>
  );
}
