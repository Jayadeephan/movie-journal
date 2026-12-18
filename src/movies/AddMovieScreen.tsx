import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { removeWish } from '../db/watchlist';
import MovieForm from './MovieForm';

export default function AddMovieScreen() {
  const nav = useNavigate();
  // Opened from "Want to watch → Watched it": start from that film, and take it off the list once saved.
  const wishId = (useLocation().state as { wish?: string } | null)?.wish;
  const wish = useLiveQuery(async () => (wishId ? (await db.watchlist.get(wishId)) ?? null : null), [wishId]);
  if (wishId && wish === undefined) return null;
  return (
    <section className="screen narrow">
      <Link to="/movies" className="back">← Movies</Link>
      <h1>Add a movie</h1>
      <MovieForm
        wish={wish ?? undefined}
        onSaved={(m) => {
          if (wish) void removeWish(wish.id);
          nav(`/movies/${m.id}`, { replace: true, state: { fresh: true } });
        }}
      />
    </section>
  );
}
