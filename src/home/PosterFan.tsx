import type { CSSProperties } from 'react';
import { useZoomLink } from '../lib/zoom';
import { Link } from 'react-router-dom';
import { useBlobUrl } from '../db/blobs';
import TitleCard from '../movies/TitleCard';
import { FROM_HOME } from '../lib/backTo';
import type { Movie } from '../types';

function FanCard({ movie, style }: { movie: Movie; style: CSSProperties }) {
  const url = useBlobUrl(movie.posterId);
  const zoom = useZoomLink(`/movies/${movie.id}`, FROM_HOME);
  return (
    <li style={style}>
      <Link to={`/movies/${movie.id}`} state={FROM_HOME} onClick={zoom} aria-label={movie.title} className="fan-card">
        <span className="fan-art" data-zoom>
        {url ? <img src={url} alt="" /> : <TitleCard title={movie.title} venue={movie.venue} />}
        </span>
      </Link>
    </li>
  );
}

/** The films before the latest one, fanned out like a hand of cards. Needs at least two. */
export default function PosterFan({ movies }: { movies: Movie[] }) {
  if (movies.length < 2) return null;
  const mid = (movies.length - 1) / 2;
  return (
    <div className="fan-wrap">
      <h3 id="h-fan" className="fan-head">Before that</h3>
      <ul className="poster-fan" aria-labelledby="h-fan">
        {movies.map((m, i) => {
          const off = i - mid;
          const style = { '--tilt': `${off * 7}deg`, '--drop': `${Math.abs(off) * 8}px`, zIndex: 10 - Math.round(Math.abs(off) * 2) } as CSSProperties;
          return <FanCard key={m.id} movie={m} style={style} />;
        })}
      </ul>
    </div>
  );
}
