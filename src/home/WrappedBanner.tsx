import { Link } from 'react-router-dom';
import { useMovies } from '../db/movies';
import { alive } from '../lib/order';
import { wrappedYear } from '../lib/home';

/** From December to January: an invitation to look back on the year. */
export default function WrappedBanner({ today }: { today: string }) {
  const movies = useMovies();
  const year = wrappedYear(today);
  if (!year || !movies?.some((m) => alive(m) && m.watchedOn.startsWith(`${year}-`))) return null;
  return (
    <Link to={`/wrapped/${year}`} className="wrapped-banner">
      <span className="wrapped-banner-title">Your {year}, wrapped</span>
      <span className="sub">Tap to look back</span>
    </Link>
  );
}
