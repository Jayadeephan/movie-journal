import { createPortal } from 'react-dom';
import { useEffect } from 'react';
import type { StickerName } from '../types';
import { STICKERS, StickerArt } from './stickers';

interface Props {
  onPick: (name: StickerName) => void;
  onCancel: () => void;
}

/** A sheet of little stickers to drop onto the page. */
export default function StickerSheet({ onPick, onCancel }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  // Drawn on <body>: the screen's entry animation makes its own layer, which would trap the sheet under the tab bar.
  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Stickers">
        <p className="label">Pick a sticker</p>
        <div className="sticker-grid">
          {STICKERS.map(([name, label]) => (
            <button key={name} type="button" className="sticker-pick" aria-label={label} onClick={() => onPick(name)}>
              <StickerArt name={name} size={56} />
            </button>
          ))}
        </div>
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
