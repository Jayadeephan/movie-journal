import { Link } from 'react-router-dom';
import { useZoomLink } from '../lib/zoom';
import type { Movie } from '../types';
import { useBlobUrl } from '../db/blobs';
import { parseLocal } from '../lib/dates';
import TitleCard from './TitleCard';

export function shortDate(iso: string): string {
  return parseLocal(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export default function PosterCard({ movie }: { movie: Movie }) {
  const url = useBlobUrl(movie.posterId);
  const zoom = useZoomLink(`/movies/${movie.id}`);
  return (
    <Link to={`/movies/${movie.id}`} onClick={zoom} className="poster-card" aria-label={[movie.title, shortDate(movie.watchedOn), movie.place, movie.fav && 'favourite'].filter(Boolean).join(', ')}>
      <div className="poster" data-zoom>
        {url ? <img src={url} alt="" /> : <TitleCard title={movie.title} venue={movie.venue} />}
        <span className="date-chip">{shortDate(movie.watchedOn)}</span>
        {movie.fav && <span className="fav-badge" aria-hidden="true">♥</span>}
        <span className="poster-shine" aria-hidden="true" />
      </div>
      {url && <span className="poster-title">{movie.title}</span>}
      {movie.place.trim() && (
        <span className="poster-place">
          <span className={`venue-dot ${movie.venue}`} aria-hidden="true" />
          {movie.place}
        </span>
      )}
    </Link>
  );
}
