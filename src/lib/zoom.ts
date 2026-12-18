import type { MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';

type VTDoc = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<unknown> } };

/**
 * A click handler for poster links: the tapped poster (marked data-zoom) grows into the page's big
 * poster, using the browser's View Transitions. Where that isn't available it's an ordinary link.
 */
export function useZoomLink(to: string, state?: object) {
  const navigate = useNavigate();
  return (e: MouseEvent<HTMLAnchorElement>) => {
    const doc = document as VTDoc;
    if (!doc.startViewTransition || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const poster = e.currentTarget.querySelector<HTMLElement>('[data-zoom]');
    if (!poster) return;
    e.preventDefault();
    poster.style.setProperty('view-transition-name', 'poster-zoom');
    const t = doc.startViewTransition(() => flushSync(() => navigate(to, { state: { ...state, zoom: true } })));
    void t.finished.finally(() => poster.style.removeProperty('view-transition-name'));
  };
}
