import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMovies } from '../db/movies';
import { useSeries } from '../db/series';
import { boardId, useBoardItems } from '../db/boards';
import { useBlobUrl } from '../db/blobs';
import { boardWords, pickWords, wrappedFacts } from '../lib/home';
import { parseLocal } from '../lib/dates';
import { getName } from '../lib/profile';
import TitleCard from '../movies/TitleCard';
import { ratingText } from '../components/Rating';
import type { Movie } from '../types';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Poster({ movie, label }: { movie: Movie; label: string }) {
  const url = useBlobUrl(movie.posterId);
  return (
    <figure className="wrapped-poster">
      <span className="kicker">{label}</span>
      <div className="wrapped-poster-art">{url ? <img src={url} alt="" /> : <TitleCard title={movie.title} venue={movie.venue} />}</div>
      {url && <figcaption>{movie.title}</figcaption>}
    </figure>
  );
}

/** Her year as tap-through story cards, one big fact each. */
export default function WrappedScreen() {
  const { year: raw } = useParams();
  const year = Number(raw);
  const valid = /^\d{4}$/.test(raw ?? '');
  const navigate = useNavigate();
  const movies = useMovies();
  const series = useSeries();
  const items = useBoardItems(boardId(valid ? year : 0));
  const [at, setAt] = useState(0);

  const close = useCallback(() => navigate('/'), [navigate]);
  const ready = valid && movies && series && items;

  const cards: { key: string; body: ReactNode }[] = [];
  if (ready) {
    const f = wrappedFacts(year, movies, series);
    const name = getName();
    cards.push({ key: 'intro', body: (
      <>
        <span className="kicker">Look back</span>
        <h1 className="wrapped-title">{name ? `${name}'s ${year}, wrapped` : `Your ${year}, wrapped`}</h1>
        <p className="wrapped-sub">Tap to see your year in films.</p>
      </>
    ) });
    if (f.films >= 1) cards.push({ key: 'films', body: (
      <>
        <span className="kicker">You watched</span>
        <p className="wrapped-big">{f.films}</p>
        <p className="wrapped-word">{f.films === 1 ? 'film' : 'films'}</p>
        <p className="wrapped-sub">{f.inTheatres} in theatres · {f.streaming} streaming</p>
      </>
    ) });
    const hours = Math.round(f.minutes / 60);
    if (hours >= 1) cards.push({ key: 'hours', body: (
      <>
        <span className="kicker">{f.allTimed ? 'You spent' : 'You spent at least'}</span>
        <p className="wrapped-big">{hours}</p>
        <p className="wrapped-word">{hours === 1 ? 'hour' : 'hours'}</p>
        <p className="wrapped-sub">watching films</p>
      </>
    ) });
    if (f.busiest && f.busiest.films >= 2) cards.push({ key: 'month', body: (
      <>
        <span className="kicker">Your busiest month</span>
        <p className="wrapped-big wrapped-name">{parseLocal(`${f.busiest.month}-01`).toLocaleDateString('en-GB', { month: 'long' })}</p>
        <p className="wrapped-sub">{plural(f.busiest.films, 'film', 'films')} that month</p>
      </>
    ) });
    if (f.topPlace && f.topCount >= 2) cards.push({ key: 'place', body: (
      <>
        <span className="kicker">Your favourite place</span>
        <p className="wrapped-big wrapped-name">{f.topPlace}</p>
        <p className="wrapped-sub">{f.topCount} films there</p>
      </>
    ) });
    if (f.favourites.length) cards.push({ key: 'favs', body: (
      <>
        <span className="kicker">Your favourites</span>
        <div className={`wrapped-posters n${f.favourites.length}`}>
          {f.favourites.map((m) => <Poster key={m.id} movie={m} label={m.rating ? ratingText(m.rating) : '♥'} />)}
        </div>
      </>
    ) });
    if (f.comfort) cards.push({ key: 'comfort', body: (
      <>
        <span className="kicker">Your comfort film</span>
        <p className="wrapped-big wrapped-name">{f.comfort.movie.title}</p>
        <p className="wrapped-sub">{f.comfort.times >= 2 ? `Watched ${f.comfort.times} times this year` : 'You went back for another round'}</p>
      </>
    ) });
    if (f.shows >= 1) cards.push({ key: 'shows', body: (
      <>
        <span className="kicker">You finished</span>
        <p className="wrapped-big">{f.shows}</p>
        <p className="wrapped-word">{f.shows === 1 ? 'show' : 'shows'}</p>
      </>
    ) });
    if (f.films >= 2 && f.first && f.latest) cards.push({ key: 'ends', body: (
      <>
        <span className="kicker">Your year, start to now</span>
        <div className="wrapped-posters">
          <Poster movie={f.first} label="First" />
          <Poster movie={f.latest} label="Latest" />
        </div>
      </>
    ) });
    const words = pickWords(boardWords(items), String(year));
    cards.push({ key: 'end', body: (
      <>
        {words && <p className="wrapped-hand">{words}</p>}
        <p className="wrapped-big wrapped-name">Here's to {year + 1}.</p>
      </>
    ) });
  }

  const count = cards.length;
  const forward = useCallback(() => (at + 1 >= count ? close() : setAt(at + 1)), [at, count, close]);
  const back = useCallback(() => setAt(Math.max(0, at - 1)), [at]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') forward();
      else if (e.key === 'ArrowLeft') back();
      else if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [forward, back, close]);

  if (!valid) return <Navigate to="/" replace />;
  if (!ready) return <div className="wrapped" />;
  const i = Math.min(at, count - 1);

  return (
    <div className="wrapped">
      <div className="wrapped-bars" aria-hidden="true">
        {cards.map((c, n) => <i key={c.key} className={n < i ? 'done' : n === i ? 'now' : ''} />)}
      </div>
      <button type="button" className="wrapped-close" aria-label="Close" onClick={close}>×</button>
      <div role="group" aria-label={`Card ${i + 1} of ${count}`} className={`wrapped-card card-${cards[i].key}`} key={cards[i].key}>
        {cards[i].body}
      </div>
      <button type="button" className="wrapped-tap prev" aria-label="Previous" onClick={back} />
      <button type="button" className="wrapped-tap next" aria-label="Next" onClick={forward} />
    </div>
  );
}
