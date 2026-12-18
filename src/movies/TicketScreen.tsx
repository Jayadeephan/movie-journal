import { useLiveQuery } from 'dexie-react-hooks';
import type { CSSProperties } from 'react';
import { usePosterTint, useStatusBarTint } from '../lib/tint';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useBackTo } from '../lib/backTo';
import { HeartToggle, RatingInput } from '../components/Rating';
import { getMovie, restoreMovie, softDeleteMovie, updateMovie } from '../db/movies';
import { entriesForMovie } from '../db/diary';
import { useBlobUrl } from '../db/blobs';
import { formatDate, weekday } from '../lib/dates';
import { useUndoToast } from '../components/toast';
import TitleCard from './TitleCard';
import { firstLine } from '../lib/text';

export default function TicketScreen() {
  const back = useBackTo('/movies', 'Movies');
  const { id = '' } = useParams();
  const nav = useNavigate();
  const undo = useUndoToast();
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh === true;
  const movie = useLiveQuery(() => getMovie(id).then((m) => m ?? null), [id]);
  const entries = useLiveQuery(() => entriesForMovie(id), [id]) ?? [];
  const poster = useBlobUrl(movie?.posterId);
  const tint = usePosterTint(poster);
  useStatusBarTint(tint);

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
    <section className={`screen narrow detail${tint ? ' tinted' : ''}`} style={tint ? ({ '--tint': tint } as CSSProperties) : undefined}>
      {tint && <div className="tint-wash" aria-hidden="true" />}
      <Link to={back.to} className="back">← {back.label}</Link>
      {fresh && <p className="printed" role="status">Added to your wall</p>}
      <article className={`ticket ${movie.venue}${fresh ? ' printing' : ''}`}>
        {poster && (
          <div className="ticket-backdrop" aria-hidden="true">
            <img src={poster} alt="" />
          </div>
        )}
        <div className="ticket-poster">
          {poster ? <img src={poster} alt={`Poster of ${movie.title}`} /> : <TitleCard title={movie.title} venue={movie.venue} />}
        </div>
        <div className="ticket-body">
          <div className="ticket-main">
            <p className="ticket-kicker">{movie.venue === 'theatre' ? 'Admit one' : 'Now streaming'}</p>
            <h1>{movie.title}</h1>
            {movie.year || movie.rewatch ? (
              <p className="sub">
                {movie.year}
                {movie.rewatch && <span className="ticket-tag">Rewatch</span>}
              </p>
            ) : null}
            {movie.note ? <p className="ticket-note">{movie.note}</p> : null}
          </div>
          <div className="ticket-stub">
            <div className="stub-cell">
              <span className="stub-label">When</span>
              <span className="stub-date">{formatDate(movie.watchedOn)} · {weekday(movie.watchedOn)}</span>
            </div>
            <div className="stub-cell">
              <span className="stub-label">Where</span>
              <span className="stub-place">{movie.place}</span>
            </div>
            <span className="stub-venue">{movie.venue === 'theatre' ? 'Theatre' : 'Streaming'}</span>
          </div>
        </div>
      </article>

      <div className="rate-row detail-rate">
        <RatingInput value={movie.rating} onChange={(rating) => void updateMovie(id, { rating })} />
        <HeartToggle on={!!movie.fav} onChange={(fav) => void updateMovie(id, { fav: fav || undefined })} />
      </div>

      <section className="linked">
        <h2>From your diary</h2>
        {entries.length > 0 && (
          <ul className="linked-list">
            {entries.map((e) => (
              <li key={e.id}>
                <Link to={`/diary/${e.id}`}>
                  <span className="linked-date">{formatDate(e.date)}</span> <span className="linked-title">{e.title || firstLine(e.body)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link to={`/diary/new?movie=${movie.id}`} className="btn ghost write-btn"><span aria-hidden="true">✎</span> Write about this movie</Link>
      </section>

      <div className="actions detail-actions">
        <Link to={`/movies/${movie.id}/edit`} className="btn ghost">Edit</Link>
        <button type="button" className="btn danger" onClick={remove}>Delete</button>
      </div>
    </section>
  );
}
