import { Link, useNavigate } from 'react-router-dom';
import SeriesForm from './SeriesForm';

export default function AddSeriesScreen() {
  const nav = useNavigate();
  return (
    <section className="screen narrow">
      <Link to="/series" className="back">← Series</Link>
      <h1>Add a series</h1>
      <SeriesForm onSaved={(s) => nav(`/series/${s.id}`, { replace: true, state: { fresh: true } })} />
    </section>
  );
}
