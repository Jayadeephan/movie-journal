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
  /** 0.5 to 5 in halves. */
  rating?: number;
  fav?: boolean;
  rewatch?: boolean;
  /** Minutes, from TMDB. */
  runtime?: number;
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
  mood?: Mood;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type Mood = 'great' | 'good' | 'okay' | 'low' | 'sad';

/** A film she wants to watch. */
export interface WatchItem {
  id: string;
  title: string;
  year?: number;
  tmdbId?: number;
  posterId?: string;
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
  rating?: number;
  fav?: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export type WordStyle = 'strip' | 'hand' | 'bold' | 'ink' | 'pink' | 'card';
export type CardTone = 'sage' | 'dusk' | 'charcoal' | 'blush';
export type PictureFrame = 'none' | 'polaroid' | 'tape';
export type StickerName = 'star' | 'heart' | 'sparkle' | 'film' | 'moon' | 'flower' | 'sun' | 'ticket';

/** One vision board per year; its id is always `board-<year>`. */
export interface Board {
  id: string;
  year: number;
  /** How many pages the board has, 2 to 6; missing means 2. */
  pages?: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

/** A picture or a words sticker on a board page. Positions are page units on a 600 × 800 page; (x, y) is the centre. */
export interface BoardItem {
  id: string;
  boardId: string;
  page: number; // 0-based, 0 to 5
  kind: 'picture' | 'words' | 'sticker';
  x: number;
  y: number;
  scale: number;
  rotate: number; // degrees
  z: number;
  blobId?: string; // pictures
  aspect?: number; // pictures: height ÷ width
  frame?: PictureFrame; // pictures; missing means none
  text?: string; // words
  style?: WordStyle; // words
  tone?: CardTone; // words in the card style
  sticker?: StickerName; // stickers
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}
