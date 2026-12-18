import { useState } from 'react';
import { buzz } from '../lib/haptics';
import { Link } from 'react-router-dom';
import { finishSeries, useSeries } from '../db/series';
import { finishedByMonth, seriesRecapLine, watchingNow } from '../lib/series';
import { parseLocal, todayLocal } from '../lib/dates';
import { EmptyTv } from '../components/Illustrations';
import SeriesCard from './SeriesCard';
import { posterQueue } from '../lib/posters';
import Fab from '../components/Fab';

/** Round tick on the poster's corner: it fills in, then the show moves to the finished wall. */
function FinishTick({ title, onDone }: { title: string; onDone(): void }) {
  const [ticked, setTicked] = useState(false);
  return (
    <button
      type="button"
      className={`finish-tick${ticked ? ' ticked' : ''}`}
      aria-label={`Finished ${title}`}
      disabled={ticked}
      onClick={() => {
        setTicked(true);
        buzz(15);
        setTimeout(onDone, 450);
      }}
    >
      <span aria-hidden="true">✓</span>
    </button>
  );
}

export default function SeriesWall() {
  const all = useSeries();
  if (!all) return null;

  if (all.length === 0) {
    return (
      <section className="screen empty">
        <EmptyTv />
        <h1>Your series</h1>
        <p>Every show you watch lands here, season by season.</p>
        <Link to="/series/new" className="btn">Add a series you're watching</Link>
      </section>
    );
  }

  const watching = watchingNow(all);
  const months = finishedByMonth(all);
  const missing = posterQueue([], all).length;

  return (
    <section className="screen">
      <h1>Your series</h1>
      {missing > 0 && <Link to="/posters" className="find-pill">Find posters for {missing}</Link>}
      {watching.length > 0 && (
        <section aria-labelledby="h-watching" className="shelf">
          <h2 id="h-watching">Watching now</h2>
          <ul className="shelf-row">
            {watching.map((s) => (
              <li key={s.id}>
                <SeriesCard series={s} />
                <FinishTick title={s.title} onDone={() => void finishSeries(s.id, todayLocal())} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {months.map((g) => (
        <section key={g.key} className="month">
          <div className="month-head">
            <h2>{parseLocal(`${g.key}-01`).toLocaleDateString('en-GB', { month: 'long' })}</h2>
            <span className="sub">{seriesRecapLine(g.items)}</span>
          </div>
          <div className="wall">
            {g.items.map((s) => <SeriesCard key={s.id} series={s} />)}
          </div>
        </section>
      ))}
      <Fab to="/series/new" label="Add a series" />
    </section>
  );
}
