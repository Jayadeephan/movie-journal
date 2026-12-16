import { useRef, useState } from 'react';
import type { BoardItem } from '../types';
import BoardPage from './BoardPage';

interface Props {
  items: BoardItem[];
  /** Told which page she turned to (phones). */
  onPage?: (page: 0 | 1) => void;
}

/** An open book: two pages side by side on wide screens, one at a time on phones. */
export default function BoardSpread({ items, onPage }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState<0 | 1>(0);

  const show = (p: 0 | 1) => {
    setPage(p);
    onPage?.(p);
  };
  const turnTo = (p: 0 | 1) => {
    const el = row.current;
    el?.scrollTo?.({ left: p * el.clientWidth, behavior: 'smooth' });
    show(p);
  };
  const onScroll = () => {
    const el = row.current;
    if (!el || el.clientWidth === 0) return;
    const p = Math.round(el.scrollLeft / el.clientWidth) === 1 ? 1 : 0;
    if (p !== page) show(p);
  };

  return (
    <div className="spread">
      <div className="spread-pages" ref={row} onScroll={onScroll}>
        <BoardPage items={items} page={0} />
        <BoardPage items={items} page={1} />
      </div>
      <div className="page-turn">
        <button type="button" className="icon-btn" aria-label="Previous page" disabled={page === 0} onClick={() => turnTo(0)}>‹</button>
        <span className="sub" aria-live="polite">Page {page + 1} of 2</span>
        <button type="button" className="icon-btn" aria-label="Next page" disabled={page === 1} onClick={() => turnTo(1)}>›</button>
      </div>
    </div>
  );
}
