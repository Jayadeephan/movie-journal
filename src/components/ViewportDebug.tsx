import { useEffect, useState } from 'react';

/**
 * Temporary: on a real iPhone, shows where Safari thinks the screen, the page and the tab bar are,
 * to find why the tab bar sometimes sits above the bottom. Only with ?debug=1 in the address.
 */
export default function ViewportDebug() {
  const on = new URLSearchParams(window.location.search).has('debug');
  const [text, setText] = useState('');
  useEffect(() => {
    if (!on) return;
    const read = () => {
      const vv = window.visualViewport;
      const bar = document.querySelector('.tabs')?.getBoundingClientRect();
      const r = (n: number | undefined) => (n === undefined ? '-' : Math.round(n));
      setText(
        [
          `inner ${r(window.innerHeight)} client ${r(document.documentElement.clientHeight)}`,
          `vv h ${r(vv?.height)} top ${r(vv?.offsetTop)} scale ${vv ? vv.scale.toFixed(2) : '-'}`,
          `scrollY ${r(window.scrollY)} scrollX ${r(window.scrollX)} doc ${r(document.documentElement.scrollHeight)}`,
          `bar top ${r(bar?.top)} bottom ${r(bar?.bottom)}`,
        ].join(' · '),
      );
    };
    read();
    const t = setInterval(read, 500);
    window.visualViewport?.addEventListener('resize', read);
    window.visualViewport?.addEventListener('scroll', read);
    window.addEventListener('scroll', read);
    return () => {
      clearInterval(t);
      window.visualViewport?.removeEventListener('resize', read);
      window.visualViewport?.removeEventListener('scroll', read);
      window.removeEventListener('scroll', read);
    };
  }, [on]);
  if (!on) return null;
  return (
    <div data-testid="viewport-debug" className="viewport-debug">
      {text || `inner ${Math.round(window.innerHeight)}`}
    </div>
  );
}
