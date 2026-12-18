import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Every new page opens at its top, not wherever the last one was scrolled to. */
export default function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
