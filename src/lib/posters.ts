import type { Movie, Series } from '../types';
import { putBlob } from '../db/blobs';
import { updateMovie } from '../db/movies';
import { updateSeries } from '../db/series';
import { downloadPoster, type TmdbResult } from './tmdb';
import { seasonLabel } from './series';

export interface PosterItem {
  kind: 'movie' | 'series';
  id: string;
  title: string;
  /** Title plus " · Season N" for a season. */
  label: string;
  date: string;
  place: string;
}

/** Every live movie and season with no poster, newest first. */
export function posterQueue(movies: Movie[], series: Series[]): PosterItem[] {
  const items: PosterItem[] = [
    ...movies
      .filter((m) => !m.deletedAt && !m.posterId)
      .map((m) => ({ kind: 'movie' as const, id: m.id, title: m.title, label: m.title, date: m.watchedOn, place: m.place })),
    ...series
      .filter((s) => !s.deletedAt && !s.posterId)
      .map((s) => ({
        kind: 'series' as const, id: s.id, title: s.title,
        label: [s.title, seasonLabel(s)].filter(Boolean).join(' · '),
        date: s.finishedOn ?? s.startedOn, place: s.place,
      })),
  ];
  return items.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

/** Download the chosen poster, then save it. Nothing is saved if the download fails. */
export async function savePoster(item: PosterItem, pick: TmdbResult): Promise<void> {
  if (!pick.posterPath) throw new Error('No poster for this match');
  const posterId = await putBlob(await downloadPoster(pick.posterPath));
  const patch = { posterId, tmdbId: pick.tmdbId, year: pick.year };
  if (item.kind === 'movie') await updateMovie(item.id, patch);
  else await updateSeries(item.id, patch);
}
