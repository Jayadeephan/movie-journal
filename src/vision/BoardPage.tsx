import { useRef, type ReactNode } from 'react';
import type { BoardItem } from '../types';
import { PAGE_H, PAGE_W } from '../lib/board';
import { usePageScale } from './usePageScale';
import BoardItemView from './BoardItemView';

interface Props {
  items: BoardItem[];
  page: 0 | 1;
  /** Drawn in place of the plain pieces (edit mode passes its own). */
  children?: ReactNode;
}

/** One paper page: a fixed 600 x 800 canvas scaled to fit its box. */
export default function BoardPage({ items, page, children }: Props) {
  const ref = useRef<HTMLElement>(null);
  const scale = usePageScale(ref);
  return (
    <section ref={ref} className="board-page" aria-label={`Page ${page + 1}`}>
      <div className="page-canvas" style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${scale})` }}>
        {children ?? items.filter((i) => i.page === page).map((i) => <BoardItemView key={i.id} item={i} />)}
      </div>
    </section>
  );
}
