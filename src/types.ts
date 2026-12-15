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
  photoIds: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}
