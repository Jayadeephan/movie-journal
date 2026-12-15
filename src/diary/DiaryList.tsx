import { Link } from 'react-router-dom';
import { useEntries } from '../db/diary';
import { useMovies } from '../db/movies';
import { useBlobUrl } from '../db/blobs';
import { formatDate, weekday } from '../lib/dates';
import { firstLine } from '../lib/text';
import type { Movie } from '../types';
import { EmptyPage } from '../components/Illustrations';

function Thumb({ movie }: { movie: Movie }) {
  const url = useBlobUrl(movie.posterId);
  return url ? <img className="entry-thumb" src={url} alt="" /> : <span className={`entry-thumb ${movie.venue}`} aria-hidden="true" />;
}

export default function DiaryList() {
  const entries = useEntries();
  const movies = useMovies() ?? [];
  if (!entries) return null;
  if (entries.length === 0) {
    return (
      <section className="screen empty">
        <EmptyPage />
        <h1>Diary</h1>
        <p>A quiet place for your days and the memories you want to keep.</p>
        <Link to="/diary/new" className="btn">Write your first entry</Link>
      </section>
    );
  }
  return (
    <section className="screen narrow">
      <h1>Diary</h1>
      <ul className="entries">
        {entries.map((e) => {
          const m = movies.find((x) => x.id === e.movieId);
          return (
            <li key={e.id}>
              <Link to={`/diary/${e.id}`} className="entry">
                <span className="entry-text">
                  <span className="entry-date">{formatDate(e.date)} · {weekday(e.date)}</span>
                  <span className="entry-line">{e.title || firstLine(e.body) || 'Photos'}</span>
                  {m && <span className="entry-movie">{m.title}</span>}
                </span>
                {m && <Thumb movie={m} />}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link to="/diary/new" className="btn fab" aria-label="New entry">
        <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" /></svg>
      </Link>
    </section>
  );
}
