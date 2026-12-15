import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getSeries } from '../db/series';
import SeriesForm from './SeriesForm';

export default function EditSeriesScreen() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const series = useLiveQuery(() => getSeries(id).then((s) => s ?? null), [id]);
  if (series === undefined) return null;
  if (series === null || series.deletedAt) {
    return (
      <section className="screen empty">
        <p>This series isn't here anymore.</p>
        <Link to="/series" className="btn ghost">Back to series</Link>
      </section>
    );
  }
  return (
    <section className="screen narrow">
      <Link to={`/series/${id}`} className="back">← Back</Link>
      <h1>Edit series</h1>
      <SeriesForm initial={series} onSaved={() => nav(`/series/${id}`, { replace: true })} />
    </section>
  );
}
