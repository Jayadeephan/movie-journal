import { Link } from 'react-router-dom';
import { useZoomLink } from '../lib/zoom';
import type { Series } from '../types';
import { useBlobUrl } from '../db/blobs';
import { seasonLabel } from '../lib/series';
import TitleCard from '../movies/TitleCard';

/** `state` rides along on the link, e.g. so the show's page knows to go back to Home. */
export default function SeriesCard({ series, state }: { series: Series; state?: unknown }) {
  const url = useBlobUrl(series.posterId);
  const zoom = useZoomLink(`/series/${series.id}`, state as object | undefined);
  const season = seasonLabel(series);
  const label = [series.title, season, series.place, series.fav && 'favourite'].filter(Boolean).join(', ');
  return (
    <Link to={`/series/${series.id}`} state={state} onClick={zoom} className={`poster-card${series.status === 'dropped' ? ' dropped' : ''}`} aria-label={label}>
      <div className="poster" data-zoom>
        {series.fav && <span className="fav-badge" aria-hidden="true">♥</span>}
        {url ? <img src={url} alt="" /> : <TitleCard title={series.title} venue="streaming" />}
        {season && <span className="date-chip">S{series.season}</span>}
        {series.status === 'dropped' && <span className="dropped-tag">Dropped</span>}
        <span className="poster-shine" aria-hidden="true" />
      </div>
      {url && <span className="poster-title">{series.title}</span>}
      {series.place.trim() && (
        <span className="poster-place">
          <span className="venue-dot streaming" aria-hidden="true" />
          {series.place}
        </span>
      )}
    </Link>
  );
}
