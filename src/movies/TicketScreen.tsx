import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getMovie, restoreMovie, softDeleteMovie } from '../db/movies';
import { entriesForMovie } from '../db/diary';
import { useBlobUrl } from '../db/blobs';
import { formatDate, weekday } from '../lib/dates';
import { useUndoToast } from '../components/toast';
import TitleCard from './TitleCard';
import { firstLine } from '../lib/text';

export default function TicketScreen() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const undo = useUndoToast();
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh === true;
  const movie = useLiveQuery(() => getMovie(id).then((m) => m ?? null), [id]);
  const entries = useLiveQuery(() => entriesForMovie(id), [id]) ?? [];
  const poster = useBlobUrl(movie?.posterId);

  if (movie === undefined) return null;
  if (movie === null || movie.deletedAt) {
    return (
      <section className="screen empty">
        <p>This movie isn't here anymore.</p>
        <Link to="/movies" className="btn ghost">Back to movies</Link>
      </section>
    );
  }

  async function remove() {
    await softDeleteMovie(id);
    undo('Movie removed', () => void restoreMovie(id));
    nav('/movies', { replace: true });
  }

  return (
    <section className="screen narrow">
      <Link to="/movies" className="back">← Movies</Link>
      {fresh && <p className="printed" role="status">Added to your wall</p>}
      <article className={`ticket ${movie.venue}${fresh ? ' printing' : ''}`}>
        <div className="ticket-poster">
          {poster ? <img src={poster} alt={`Poster of ${movie.title}`} /> : <TitleCard title={movie.title} venue={movie.venue} />}
        </div>
        <div className="ticket-body">
          <div className="ticket-main">
            <h1>{movie.title}</h1>
            {movie.year ? <p className="sub">{movie.year}</p> : null}
            {movie.note ? <p className="ticket-note">{movie.note}</p> : null}
          </div>
          <div className="ticket-stub">
            <span className="stub-date">{formatDate(movie.watchedOn)} · {weekday(movie.watchedOn)}</span>
            <span className="stub-place">{movie.place}</span>
            <span className="stub-venue">{movie.venue === 'theatre' ? 'Theatre' : 'Streaming'}</span>
          </div>
        </div>
      </article>

      <section className="linked">
        <h2>From your diary</h2>
        {entries.length > 0 && (
          <ul className="linked-list">
            {entries.map((e) => (
              <li key={e.id}>
                <Link to={`/diary/${e.id}`}>
                  <span className="sub">{formatDate(e.date)}</span> {e.title || firstLine(e.body)}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link to={`/diary/new?movie=${movie.id}`} className="btn ghost">Write about this movie</Link>
      </section>

      <div className="actions">
        <Link to={`/movies/${movie.id}/edit`} className="btn ghost">Edit</Link>
        <button type="button" className="btn danger" onClick={remove}>Delete</button>
      </div>
    </section>
  );
}
