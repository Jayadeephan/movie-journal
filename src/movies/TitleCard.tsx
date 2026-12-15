import type { Venue } from '../types';

/** Stand-in poster: venue-coloured card with the title in display type. */
export default function TitleCard({ title, venue }: { title: string; venue: Venue }) {
  return (
    <div className={`title-card ${venue}`} data-testid="title-card">
      <span className="clamp-3">{title}</span>
    </div>
  );
}
