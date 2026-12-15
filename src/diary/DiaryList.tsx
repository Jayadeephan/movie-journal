import { Link } from 'react-router-dom';
import { useEntries } from '../db/diary';
import { useMovies } from '../db/movies';
import { useBlobUrl } from '../db/blobs';
import { formatDate, weekday } from '../lib/dates';
import { firstLine } from '../lib/text';
import type { Venue } from '../types';
import { useSeries } from '../db/series';
import { seasonLabel } from '../lib/series';
import { EmptyPage } from '../components/Illustrations';

function Thumb({ posterId, venue }: { posterId?: string; venue: Venue }) {
  const url = useBlobUrl(posterId);
  return url ? <img className="entry-thumb" src={url} alt="" /> : <span className={`entry-thumb ${venue}`} aria-hidden="true" />;
}

export default function DiaryList() {
  const entries = useEntries();
  const movies = useMovies() ?? [];
  const series = useSeries() ?? [];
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
          const s = series.find((x) => x.id === e.seriesId);
          const linkTitle = m ? m.title : s ? [s.title, seasonLabel(s)].filter(Boolean).join(' · ') : null;
          return (
            <li key={e.id}>
              <Link to={`/diary/${e.id}`} className="entry">
                <span className="entry-text">
                  <span className="entry-date">{formatDate(e.date)} · {weekday(e.date)}</span>
                  <span className="entry-line">{e.title || firstLine(e.body) || 'Photos'}</span>
                  {linkTitle && <span className="entry-movie">{linkTitle}</span>}
                </span>
                {m && <Thumb posterId={m.posterId} venue={m.venue} />}
                {s && <Thumb posterId={s.posterId} venue="streaming" />}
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
