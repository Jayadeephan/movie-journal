import { Link, useNavigate } from 'react-router-dom';
import MovieForm from './MovieForm';

export default function AddMovieScreen() {
  const nav = useNavigate();
  return (
    <section className="screen narrow">
      <Link to="/movies" className="back">← Movies</Link>
      <h1>Add a movie</h1>
      <MovieForm onSaved={(m) => nav(`/movies/${m.id}`, { replace: true, state: { fresh: true } })} />
    </section>
  );
}
