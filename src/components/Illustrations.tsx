/** Small hand-drawn style illustrations for empty screens. Decorative only. */

export function EmptyReel() {
  return (
    <svg className="illo" aria-hidden="true" viewBox="0 0 160 120" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="58" cy="58" r="38" />
      <circle cx="58" cy="58" r="6" />
      <circle cx="58" cy="34" r="9" /><circle cx="58" cy="82" r="9" /><circle cx="34" cy="58" r="9" /><circle cx="82" cy="58" r="9" />
      <path d="M96 58h40c8 0 12 6 12 12v30" />
      <path d="M118 52v12M128 52v12M138 58v6" opacity=".5" />
      <path className="spark" d="M140 18l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
    </svg>
  );
}

export function EmptyPage() {
  return (
    <svg className="illo" aria-hidden="true" viewBox="0 0 160 120" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M30 18h70l18 18v70H30z" />
      <path d="M100 18v18h18" />
      <path d="M44 52h58M44 66h58M44 80h36" opacity=".5" />
      <path d="M128 30l10 10-38 38-14 4 4-14z" />
      <path className="spark" d="M24 96l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
    </svg>
  );
}

export function EmptyBoard() {
  return (
    <svg className="illo" aria-hidden="true" viewBox="0 0 160 120" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="20" y="14" width="120" height="92" rx="6" />
      <rect x="32" y="26" width="40" height="30" rx="2" transform="rotate(-4 52 41)" />
      <rect x="84" y="24" width="44" height="22" rx="2" transform="rotate(3 106 35)" />
      <rect x="80" y="56" width="46" height="38" rx="2" transform="rotate(-2 103 75)" />
      <path d="M34 70h36M34 80h28M34 90h32" opacity=".5" />
      <path className="spark" d="M146 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
    </svg>
  );
}

export function EmptyTv() {
  return (
    <svg className="illo" aria-hidden="true" viewBox="0 0 160 120" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="22" y="30" width="104" height="70" rx="10" />
      <rect x="32" y="40" width="70" height="50" rx="4" opacity=".5" />
      <circle cx="114" cy="50" r="4" /><circle cx="114" cy="64" r="4" />
      <path d="M58 30l-14-18M90 30l14-18" />
      <path d="M50 100l-6 10M98 100l6 10" />
      <path className="spark" d="M140 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
    </svg>
  );
}
