export type Venue = 'theatre' | 'streaming';

export interface Movie {
  id: string;
  title: string;
  year?: number;
  tmdbId?: number;
  posterId?: string;
  watchedOn: string; // YYYY-MM-DD
  venue: Venue;
  place: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface DiaryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title?: string;
  body: string;
  movieId?: string;
  seriesId?: string;
  photoIds: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type SeriesStatus = 'watching' | 'finished' | 'dropped';

/** One season of a show (or a whole miniseries when season is absent). */
export interface Series {
  id: string;
  title: string;
  year?: number;
  tmdbId?: number;
  posterId?: string;
  season?: number;
  place: string; // streaming service or channel
  startedOn: string; // YYYY-MM-DD
  finishedOn?: string; // YYYY-MM-DD, set when finished or dropped
  status: SeriesStatus;
  note?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}
