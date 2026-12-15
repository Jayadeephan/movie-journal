import type { Movie, Venue } from '../types';

let n = 0;
export function movie(p: Partial<Movie> & { watchedOn: string }): Movie {
  n += 1;
  const ts = p.createdAt ?? `2026-01-01T00:00:${String(n % 60).padStart(2, '0')}.000Z`;
  return {
    id: `m${n}`,
    title: `Film ${n}`,
    venue: 'theatre' as Venue,
    place: 'PVR',
    createdAt: ts,
    updatedAt: ts,
    ...p,
  };
}
