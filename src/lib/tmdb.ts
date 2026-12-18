export interface TmdbResult {
  tmdbId: number;
  title: string;
  year?: number;
  posterPath?: string;
}

const API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/w342';

const token = (): string => (import.meta.env.VITE_TMDB_TOKEN as string | undefined)?.trim() ?? '';

export function hasTmdb(): boolean {
  return token().length > 0;
}

interface Raw {
  id: number;
  title: string;
  release_date?: string;
  poster_path?: string | null;
}

/** Sends only the typed title to TMDB. */
export async function searchMovies(query: string, signal?: AbortSignal): Promise<TmdbResult[]> {
  const q = query.trim();
  if (q.length < 2 || !hasTmdb()) return [];
  const res = await fetch(`${API}/search/movie?query=${encodeURIComponent(q)}&include_adult=false`, {
    headers: { Authorization: `Bearer ${token()}`, accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new Error(`Movie search failed (${res.status})`);
  const data = (await res.json()) as { results?: Raw[] };
  return (data.results ?? []).slice(0, 8).map((r) => {
    const y = Number(r.release_date?.slice(0, 4));
    return {
      tmdbId: r.id,
      title: r.title,
      year: y > 0 ? y : undefined,
      posterPath: r.poster_path || undefined,
    };
  });
}

interface RawTv {
  id: number;
  name: string;
  first_air_date?: string;
  poster_path?: string | null;
}

/** TV shows by name. Sends only the typed title to TMDB. */
export async function searchSeries(query: string, signal?: AbortSignal): Promise<TmdbResult[]> {
  const q = query.trim();
  if (q.length < 2 || !hasTmdb()) return [];
  const res = await fetch(`${API}/search/tv?query=${encodeURIComponent(q)}&include_adult=false`, {
    headers: { Authorization: `Bearer ${token()}`, accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new Error(`Series search failed (${res.status})`);
  const data = (await res.json()) as { results?: RawTv[] };
  return (data.results ?? []).slice(0, 8).map((r) => {
    const y = Number(r.first_air_date?.slice(0, 4));
    return { tmdbId: r.id, title: r.name, year: y > 0 ? y : undefined, posterPath: r.poster_path || undefined };
  });
}

export async function downloadPoster(posterPath: string): Promise<Blob> {
  const res = await fetch(`${IMG}${posterPath}`);
  if (!res.ok) throw new Error(`Poster download failed (${res.status})`);
  return res.blob();
}

/** A film's length in minutes, or undefined when TMDB doesn't know it. Sends only the film's TMDB id. */
export async function movieRuntime(tmdbId: number, signal?: AbortSignal): Promise<number | undefined> {
  if (!hasTmdb()) return undefined;
  const res = await fetch(`${API}/movie/${tmdbId}`, { headers: { Authorization: `Bearer ${token()}`, accept: 'application/json' }, signal });
  if (!res.ok) throw new Error(`Movie details failed (${res.status})`);
  const r = ((await res.json()) as { runtime?: number | null }).runtime;
  return typeof r === 'number' && Number.isInteger(r) && r > 0 ? r : undefined;
}
