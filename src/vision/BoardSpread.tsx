import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { BoardItem } from '../types';
import BoardPage from './BoardPage';

interface Props {
  items: BoardItem[];
  /** How many pages the board has. */
  count: number;
  /** Told which page she turned to (the leftmost one showing). */
  onPage?: (page: number) => void;
  /** Edit mode draws each page's pieces itself. */
  renderPage?: (page: number) => ReactNode;
  onBackground?: (page: number) => void;
  /** Ask to turn to a page; `n` changes for each new ask. */
  goTo?: { page: number; n: number };
  /** The page to open on. */
  start?: number;
}

/** An open book: one page at a time on phones, a two-page spread on wide screens. */
export default function BoardSpread({ items, count, onPage, renderPage, onBackground, goTo, start = 0 }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(() => Math.max(0, Math.min(start, count - 1)));
  const [perView, setPerView] = useState(1);
  const used = useRef(0);

  const measure = useCallback(() => {
    const el = row.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first || first.clientWidth === 0) return { width: 0, per: 1 };
    return { width: first.clientWidth, per: Math.max(1, Math.round(el.clientWidth / first.clientWidth)) };
  }, []);

  const show = useCallback(
    (p: number) => {
      setPage(p);
      onPage?.(p);
    },
    [onPage],
  );

  const turnTo = useCallback(
    (want: number, behavior: ScrollBehavior = 'smooth') => {
      const { width, per } = measure();
      // The leftmost page showing: on a two-page spread the last view still shows two pages.
      const p = Math.max(0, Math.min(want, count - per));
      row.current?.scrollTo?.({ left: p * width, behavior });
      show(p);
    },
    [count, measure, show],
  );

  useEffect(() => {
    const onResize = () => setPerView(measure().per);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measure, count]);

  // Open on the start page without an animation.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (page > 0) turnTo(page, 'auto');
  }, [page, turnTo]);

  // A page asked for (say, one just added) is turned to once it exists.
  useEffect(() => {
    if (!goTo || goTo.n === used.current || goTo.page >= count) return;
    used.current = goTo.n;
    turnTo(goTo.page);
  }, [goTo, count, turnTo]);

  // A removed page can leave her past the end.
  useEffect(() => {
    if (page > count - 1) turnTo(count - 1);
  }, [page, count, turnTo]);

  const onScroll = () => {
    const el = row.current;
    const { width } = measure();
    if (!el || width === 0) return;
    const p = Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / width)));
    if (p !== page) show(p);
  };

  const last = Math.min(page + perView, count);
  const label = perView > 1 && last - page > 1 ? `Pages ${page + 1}–${last} of ${count}` : `Page ${page + 1} of ${count}`;

  return (
    <div className={`spread${count > 2 ? ' many' : ''}`}>
      <div className="spread-pages" ref={row} onScroll={onScroll}>
        {Array.from({ length: count }, (_, p) => (
          <BoardPage key={p} items={items} page={p} onBackground={onBackground && (() => onBackground(p))}>
            {renderPage?.(p)}
          </BoardPage>
        ))}
      </div>
      <div className="page-turn">
        <button type="button" className="icon-btn" aria-label="Previous page" disabled={page === 0} onClick={() => turnTo(page - perView)}>‹</button>
        <span className="sub" aria-live="polite">{label}</span>
        <button type="button" className="icon-btn" aria-label="Next page" disabled={page + perView >= count} onClick={() => turnTo(page + perView)}>›</button>
      </div>
    </div>
  );
}
