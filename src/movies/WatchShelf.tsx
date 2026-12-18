import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { removeWish, useWishes } from '../db/watchlist';
import { useBlobUrl } from '../db/blobs';
import { buzz } from '../lib/haptics';
import type { WatchItem } from '../types';
import TitleCard from './TitleCard';

function WishPoster({ wish }: { wish: WatchItem }) {
  const url = useBlobUrl(wish.posterId);
  return <div className="poster">{url ? <img src={url} alt="" /> : <TitleCard title={wish.title} venue="streaming" />}</div>;
}

/** The title shows under real art only: a title card already prints it. */
function WishCard({ wish, onOpen }: { wish: WatchItem; onOpen(): void }) {
  const url = useBlobUrl(wish.posterId);
  return (
    <button type="button" className="wish-card" aria-label={wish.title} onClick={onOpen}>
      <div className="poster">{url ? <img src={url} alt="" /> : <TitleCard title={wish.title} venue="streaming" />}</div>
      {url && <span className="wish-title">{wish.title}</span>}
    </button>
  );
}

function WishSheet({ wish, onClose }: { wish: WatchItem; onClose(): void }) {
  const nav = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet wish-sheet" role="dialog" aria-modal="true" aria-label={wish.title}>
        <div className="wish-sheet-head">
          <WishPoster wish={wish} />
          <div>
            <p className="kicker">Want to watch</p>
            <h2>{wish.title}</h2>
            {wish.year && <p className="sub">{wish.year}</p>}
          </div>
        </div>
        <div className="actions">
          <button type="button" className="btn" onClick={() => nav('/movies/new', { state: { wish: wish.id } })}>
            <span aria-hidden="true">✓</span> Watched it
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              buzz(8);
              void removeWish(wish.id);
              onClose();
            }}
          >
            Remove
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** "Want to watch": films she's saving for later, at the top of the Movies tab. */
export default function WatchShelf() {
  const wishes = useWishes();
  const [open, setOpen] = useState<WatchItem | null>(null);
  if (!wishes) return null;
  return (
    <section className="wish-shelf" aria-labelledby="h-wish">
      <div className="month-head">
        <h2 id="h-wish">Want to watch</h2>
        {wishes.length > 0 && <span className="sub">{wishes.length} saved</span>}
      </div>
      {wishes.length === 0 ? (
        <Link to="/movies/wish" className="wish-empty"><span aria-hidden="true">＋</span> Add a film you want to see</Link>
      ) : (
        <ul className="wish-row">
          {wishes.map((w) => (
            <li key={w.id}>
              <WishCard wish={w} onOpen={() => setOpen(w)} />
            </li>
          ))}
          <li>
            <Link to="/movies/wish" className="wish-add" aria-label="Add a film you want to see"><span aria-hidden="true">＋</span></Link>
          </li>
        </ul>
      )}
      {open && <WishSheet wish={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
