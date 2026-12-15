import type { Movie, Series, Venue } from '../types';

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

export function series(p: Partial<Series> & { startedOn: string }): Series {
  n += 1;
  const ts = p.createdAt ?? `2026-01-01T00:00:${String(n % 60).padStart(2, '0')}.000Z`;
  return {
    id: `s${n}`,
    title: `Show ${n}`,
    place: 'Netflix',
    status: 'watching',
    createdAt: ts,
    updatedAt: ts,
    ...p,
  };
}
