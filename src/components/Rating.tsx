import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { buzz } from '../lib/haptics';

/** "No rating", "4 stars", "3½ stars". */
export function ratingText(v?: number): string {
  if (!v) return 'No rating';
  const whole = Math.floor(v);
  const half = v % 1 ? '½' : '';
  return `${whole || ''}${half} ${v <= 1 ? 'star' : 'stars'}`;
}

const STAR = 'M12 2.6l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8z';

function StarRow({ value }: { value: number }) {
  return (
    <span className="star-row" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = value >= n ? 100 : value >= n - 0.5 ? 50 : 0;
        return (
          <span key={n} className={`star${fill ? ' lit' : ''}`}>
            <svg viewBox="0 0 24 24" className="star-empty"><path d={STAR} /></svg>
            <span className="star-fill" style={{ width: `${fill}%` }}>
              <svg viewBox="0 0 24 24"><path d={STAR} /></svg>
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Read-only stars, for showing a rating. */
export function Stars({ value }: { value: number }) {
  return (
    <span className="stars small" role="img" aria-label={ratingText(value)}>
      <StarRow value={value} />
    </span>
  );
}

/** Tap or drag across the stars (half steps); tap the same spot again to clear. Arrow keys work too. */
export function RatingInput({ value, onChange, label = 'Rating' }: { value?: number; onChange(v: number | undefined): void; label?: string }) {
  // Shown at once, before a saved value comes back, so quick taps and key presses build on each other.
  const [shown, setShown] = useState(value ?? 0);
  useEffect(() => setShown(value ?? 0), [value]);
  const v = shown;
  const drag = useRef<{ clear: boolean } | null>(null);

  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const ratio = r.width ? Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) : 0;
    return Math.max(0.5, Math.ceil(ratio * 10) / 2);
  };
  const set = (n: number) => {
    if (n === v) return;
    setShown(n);
    onChange(n ? n : undefined);
    buzz(8);
  };

  return (
    <div
      className="stars stars-input"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={5}
      aria-valuenow={v}
      aria-valuetext={ratingText(v)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const n = at(e);
        drag.current = { clear: n === v };
        if (n !== v) set(n);
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const n = at(e);
        if (n !== v) {
          drag.current.clear = false;
          set(n);
        }
      }}
      onPointerUp={() => {
        if (drag.current?.clear) set(0);
        drag.current = null;
      }}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e: KeyboardEvent) => {
        const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.5 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.5 : 0;
        if (step) set(Math.min(5, Math.max(0, v + step)));
        else if (e.key === 'Home' || e.key === 'Delete' || e.key === 'Backspace') set(0);
        else if (e.key === 'End') set(5);
        else return;
        e.preventDefault();
      }}
    >
      <StarRow value={v} />
    </div>
  );
}

/** The favourite heart. Pops when switched on. */
export function HeartToggle({ on, onChange }: { on: boolean; onChange(on: boolean): void }) {
  const [pop, setPop] = useState(false);
  return (
    <button
      type="button"
      className={`heart-btn${on ? ' on' : ''}${pop ? ' pop' : ''}`}
      aria-label="Favourite"
      aria-pressed={on}
      onClick={() => {
        if (!on) setPop(true);
        buzz(on ? 8 : 15);
        onChange(!on);
      }}
      onAnimationEnd={() => setPop(false)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.6 8 3.4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 5.4 3.5 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" />
      </svg>
      <i className="heart-burst" aria-hidden="true" />
    </button>
  );
}
