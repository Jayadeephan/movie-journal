import { Link } from 'react-router-dom';
import { MOODS, moodEmoji } from '../lib/mood';
import { useEntries } from '../db/diary';
import { useMovies } from '../db/movies';
import { useBlobUrl } from '../db/blobs';
import { formatDate, monthKey, monthLabel, weekday } from '../lib/dates';
import { firstLine } from '../lib/text';
import type { Venue } from '../types';
import { useSeries } from '../db/series';
import { seasonLabel } from '../lib/series';
import { EmptyPage } from '../components/Illustrations';
import Fab from '../components/Fab';
import type { DiaryEntry } from '../types';

/** First photo as a small print, with a count when there are more. */
function Photo({ ids }: { ids: string[] }) {
  const url = useBlobUrl(ids[0]);
  return (
    <span className="entry-photo">
      {url ? <img src={url} alt="" /> : <span className="entry-photo-blank" />}
      {ids.length > 1 && <span className="entry-photo-more">+{ids.length - 1}</span>}
    </span>
  );
}

function groupByMonth(entries: DiaryEntry[]): { key: string; items: DiaryEntry[] }[] {
  const groups: { key: string; items: DiaryEntry[] }[] = [];
  for (const e of entries) {
    const key = monthKey(e.date);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(e);
    else groups.push({ key, items: [e] });
  }
  return groups;
}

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
      {groupByMonth(entries).map((g) => (
        <section key={g.key} className="entry-month">
          <h2 className="entry-month-head">{monthLabel(g.key)}</h2>
          <ul className="entries">
            {g.items.map((e) => {
              const m = movies.find((x) => x.id === e.movieId);
              const s = series.find((x) => x.id === e.seriesId);
              const linkTitle = m ? m.title : s ? [s.title, seasonLabel(s)].filter(Boolean).join(' · ') : null;
              const photos = e.photoIds ?? [];
              return (
                <li key={e.id}>
                  <Link to={`/diary/${e.id}`} className="entry">
                    <span className="entry-text">
                      <span className="entry-date">
                        {formatDate(e.date)} · {weekday(e.date)}
                        {e.mood && <span className="entry-mood" role="img" aria-label={`Mood: ${MOODS.find((m) => m.value === e.mood)?.label}`}>{moodEmoji(e.mood)}</span>}
                      </span>
                      <span className="entry-line">{e.title || firstLine(e.body) || 'Photos'}</span>
                      {linkTitle && <span className="entry-movie">{linkTitle}</span>}
                    </span>
                    {photos.length > 0 ? (
                      <Photo ids={photos} />
                    ) : (
                      <>
                        {m && <Thumb posterId={m.posterId} venue={m.venue} />}
                        {s && <Thumb posterId={s.posterId} venue="streaming" />}
                      </>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <Fab to="/diary/new" label="New entry" />
    </section>
  );
}
