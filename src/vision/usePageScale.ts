import { useLayoutEffect, useState, type RefObject } from 'react';
import { PAGE_W } from '../lib/board';

/** How much to scale a 600-unit page so it fills its box. 1 when the size can't be measured. */
export function usePageScale(ref: RefObject<HTMLElement | null>): number {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setScale(el.clientWidth > 0 ? el.clientWidth / PAGE_W : 1);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return scale;
}
