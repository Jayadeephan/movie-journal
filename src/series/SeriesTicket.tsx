import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { dropSeries, finishSeries, getSeries, restoreSeries, softDeleteSeries } from '../db/series';
import { entriesForSeries } from '../db/diary';
import { useBlobUrl } from '../db/blobs';
import { formatDate, todayLocal } from '../lib/dates';
import { seasonLabel } from '../lib/series';
import { firstLine } from '../lib/text';
import { useUndoToast } from '../components/toast';
import TitleCard from '../movies/TitleCard';
import type { Series } from '../types';

/** One short line per date, so a date never breaks across lines on a phone. */
function dateLines(s: Series): string[] {
  if (s.status === 'watching' || !s.finishedOn) return [`Watching since ${formatDate(s.startedOn)}`];
  const verb = s.status === 'dropped' ? 'Stopped' : 'Finished';
  return [`Started ${formatDate(s.startedOn)}`, `${verb} ${formatDate(s.finishedOn)}`];
}

export default function SeriesTicket() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const undo = useUndoToast();
  const fresh = (useLocation().state as { fresh?: boolean } | null)?.fresh === true;
  const series = useLiveQuery(() => getSeries(id).then((s) => s ?? null), [id]);
  const entries = useLiveQuery(() => entriesForSeries(id), [id]) ?? [];
  const poster = useBlobUrl(series?.posterId);

  if (series === undefined) return null;
  if (series === null || series.deletedAt) {
    return (
      <section className="screen empty">
        <p>This series isn't here anymore.</p>
        <Link to="/series" className="btn ghost">Back to series</Link>
      </section>
    );
  }

  async function remove() {
    await softDeleteSeries(id);
    undo('Series removed', () => void restoreSeries(id));
    nav('/series', { replace: true });
  }

  const season = seasonLabel(series);

  return (
    <section className="screen narrow">
      <Link to="/series" className="back">← Series</Link>
      {fresh && <p className="printed" role="status">Added to your shelf</p>}
      <article className={`ticket streaming${series.status === 'dropped' ? ' dropped' : ''}${fresh ? ' printing' : ''}`}>
        <div className="ticket-poster">
          {poster ? <img src={poster} alt={`Poster of ${series.title}`} /> : <TitleCard title={series.title} venue="streaming" />}
        </div>
        <div className="ticket-body">
          <div className="ticket-main">
            <h1>{series.title}</h1>
            {season && <p className="ticket-season">{season}</p>}
            {series.note ? <p className="ticket-note">{series.note}</p> : null}
          </div>
          <div className="ticket-stub">
            {dateLines(series).map((l) => <span key={l} className="stub-date nowrap">{l}</span>)}
            <span className="stub-place">{series.place}</span>
            <span className="stub-venue">{series.status === 'dropped' ? 'Dropped' : series.status === 'finished' ? 'Finished' : 'Watching'}</span>
          </div>
        </div>
      </article>

      {series.status === 'watching' && (
        <div className="actions">
          <button type="button" className="btn" onClick={() => void finishSeries(id, todayLocal())}>Finished</button>
          <button type="button" className="btn ghost" onClick={() => void dropSeries(id, todayLocal())}>Dropped</button>
        </div>
      )}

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
        <Link to={`/diary/new?series=${series.id}`} className="btn ghost">Write about this series</Link>
      </section>

      <div className="actions">
        <Link to={`/series/${series.id}/edit`} className="btn ghost">Edit</Link>
        <button type="button" className="btn danger" onClick={remove}>Delete</button>
      </div>
    </section>
  );
}
