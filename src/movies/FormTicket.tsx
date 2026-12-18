import type { Venue } from '../types';
import { useBlobUrl } from '../db/blobs';
import { parseLocal } from '../lib/dates';
import TitleCard from './TitleCard';

interface Props {
  title: string;
  venue: Venue;
  /** ISO date, or '' while the date box is empty. */
  date: string;
  place: string;
  /** Small line under the title, e.g. "Season 2". */
  extra?: string;
  /** TMDB poster path of the picked result, if any. */
  posterPath?: string;
  /** Poster already saved with the entry being edited. */
  posterId?: string;
  placeholder: string;
  /** Overrides for the watchlist preview. */
  kicker?: string;
  stub?: [string, string];
}

export function shortDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  return parseLocal(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** A live preview of the ticket the form will print. Decorative: the fields below carry the real values. */
export default function FormTicket({ title, venue, date, place, extra, posterPath, posterId, placeholder, kicker, stub }: Props) {
  const saved = useBlobUrl(posterId);
  const src = posterPath ? `https://image.tmdb.org/t/p/w185${posterPath}` : saved;
  const name = title.trim();
  return (
    <div className={`form-ticket ${venue}`} aria-hidden="true">
      <div className="form-ticket-poster">
        {src ? <img src={src} alt="" /> : <TitleCard title={name || '?'} venue={venue} />}
      </div>
      <div className="form-ticket-body">
        <p className="form-ticket-kicker">{kicker ?? (venue === 'theatre' ? 'Admit one' : 'Now streaming')}</p>
        <p className={`form-ticket-title${name ? '' : ' empty'}`}>{name || placeholder}</p>
        {extra && <p className="form-ticket-extra">{extra}</p>}
        <div className="form-ticket-stub">
          <span>{stub?.[0] ?? (shortDate(date) || 'Pick a date')}</span>
          <span className="form-ticket-place">{stub?.[1] ?? (place.trim() || (venue === 'theatre' ? 'Where?' : 'Which app?'))}</span>
        </div>
      </div>
    </div>
  );
}
