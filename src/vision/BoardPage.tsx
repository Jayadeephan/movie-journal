import { useRef, type MouseEvent, type ReactNode } from 'react';
import type { BoardItem } from '../types';
import { PAGE_H, PAGE_W } from '../lib/board';
import { PageScale, usePageScale } from './usePageScale';
import BoardItemView from './BoardItemView';

interface Props {
  items: BoardItem[];
  page: number;
  /** Drawn in place of the plain pieces (edit mode passes its own). */
  children?: ReactNode;
  /** A tap on the paper itself, not on a piece. */
  onBackground?: () => void;
}

/** One paper page: a fixed 600 x 800 canvas scaled to fit its box. */
export default function BoardPage({ items, page, children, onBackground }: Props) {
  const ref = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const scale = usePageScale(ref);
  const onClick = onBackground
    ? (e: MouseEvent) => {
        if (e.target === ref.current || e.target === canvas.current) onBackground();
      }
    : undefined;
  return (
    <section ref={ref} className="board-page" aria-label={`Page ${page + 1}`} onClick={onClick}>
      <div ref={canvas} className="page-canvas" style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${scale})` }}>
        <PageScale.Provider value={scale}>
          {children ?? items.filter((i) => i.page === page).map((i) => <BoardItemView key={i.id} item={i} />)}
        </PageScale.Provider>
      </div>
    </section>
  );
}
