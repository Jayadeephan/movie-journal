import type { ReactNode } from 'react';
import type { StickerName } from '../types';

/** Natural size of a sticker at scale 1, in page units. */
export const STICKER_SIZE = 96;

const STAR = 'M50 6 61 36 93 37 68 57 77 89 50 71 23 89 32 57 7 37 39 36Z';
const HEART = 'M50 88C20 66 8 50 8 33 8 19 19 9 32 9c8 0 14 4 18 11 4-7 10-11 18-11 13 0 24 10 24 24 0 17-12 33-42 55Z';
const SPARKLE = 'M50 4C54 34 66 46 96 50 66 54 54 66 50 96 46 66 34 54 4 50 34 46 46 34 50 4Z';
const MOON = 'M62 8A42 42 0 1 0 92 62 34 34 0 1 1 62 8Z';

/** Each sticker: a die-cut white edge (the outline drawn thick in white), then the art. */
const ART: Record<StickerName, ReactNode> = {
  star: <path d={STAR} fill="#f6c443" stroke="#d9952a" strokeWidth="3" strokeLinejoin="round" />,
  heart: <path d={HEART} fill="#ef6f8e" stroke="#c94467" strokeWidth="3" strokeLinejoin="round" />,
  sparkle: (
    <>
      <path d={SPARKLE} fill="#fff1b8" stroke="#e2b43c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M82 10 85 18 93 21 85 24 82 32 79 24 71 21 79 18Z" fill="#f6c443" />
    </>
  ),
  film: (
    <>
      <circle cx="50" cy="50" r="42" fill="#2b2326" stroke="#120d0f" strokeWidth="3" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <circle key={a} cx={50 + 24 * Math.cos((a * Math.PI) / 180)} cy={50 + 24 * Math.sin((a * Math.PI) / 180)} r="9" fill="#f3e4cf" />
      ))}
      <circle cx="50" cy="50" r="6" fill="#ff8a6b" />
    </>
  ),
  moon: (
    <>
      <path d={MOON} fill="#fbe7a1" stroke="#d6b052" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="40" cy="44" r="5" fill="#ecd17f" />
      <circle cx="52" cy="70" r="4" fill="#ecd17f" />
    </>
  ),
  flower: (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="50" cy="27" rx="15" ry="22" fill="#f7a8b8" stroke="#d9768e" strokeWidth="2.5" transform={`rotate(${a} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="13" fill="#f6c443" stroke="#d9952a" strokeWidth="2.5" />
    </>
  ),
  sun: (
    <>
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M50 4 56 20 44 20Z" fill="#ff9a52" transform={`rotate(${i * 30} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="26" fill="#ffc24a" stroke="#e5892f" strokeWidth="3" />
    </>
  ),
  ticket: (
    <>
      <path d="M8 26h84v14a10 10 0 0 0 0 20v14H8V60a10 10 0 0 0 0-20Z" fill="#ff8a6b" stroke="#c9553a" strokeWidth="3" strokeLinejoin="round" />
      <path d="M68 28v44" stroke="#fff3e8" strokeWidth="2.5" strokeDasharray="4 4" />
      <text x="38" y="56" textAnchor="middle" fontFamily="'Big Shoulders Display', Impact, sans-serif" fontWeight="800" fontSize="17" fill="#fff3e8">ADMIT</text>
    </>
  ),
};

const OUTLINE: Partial<Record<StickerName, ReactNode>> = {
  star: <path d={STAR} />,
  heart: <path d={HEART} />,
  sparkle: <path d={SPARKLE} />,
  film: <circle cx="50" cy="50" r="42" />,
  moon: <path d={MOON} />,
  flower: <circle cx="50" cy="50" r="40" />,
  sun: <circle cx="50" cy="50" r="44" />,
  ticket: <path d="M8 26h84v48H8Z" />,
};

export const STICKERS: [StickerName, string][] = [
  ['star', 'Star'], ['heart', 'Heart'], ['sparkle', 'Sparkle'], ['film', 'Film reel'],
  ['moon', 'Moon'], ['flower', 'Flower'], ['sun', 'Sun'], ['ticket', 'Ticket'],
];

export const stickerLabel = (name?: StickerName) => STICKERS.find(([n]) => n === name)?.[1] ?? 'Sticker';

export function StickerArt({ name, size = STICKER_SIZE }: { name: StickerName; size?: number }) {
  return (
    <svg className="deco" viewBox="-6 -6 112 112" width={size} height={size} aria-hidden="true">
      <g fill="#fffdf8" stroke="#fffdf8" strokeWidth="12" strokeLinejoin="round">{OUTLINE[name]}</g>
      {ART[name]}
    </svg>
  );
}
