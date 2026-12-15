import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getMovie } from '../db/movies';
import MovieForm from './MovieForm';

export default function EditMovieScreen() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const movie = useLiveQuery(() => getMovie(id).then((m) => m ?? null), [id]);
  if (movie === undefined) return null;
  if (movie === null || movie.deletedAt) {
    return (
      <section className="screen empty">
        <p>This movie isn't here anymore.</p>
        <Link to="/movies" className="btn ghost">Back to movies</Link>
      </section>
    );
  }
  return (
    <section className="screen narrow">
      <Link to={`/movies/${id}`} className="back">← Back</Link>
      <h1>Edit movie</h1>
      <MovieForm initial={movie} onSaved={() => nav(`/movies/${id}`, { replace: true })} />
    </section>
  );
}
