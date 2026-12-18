import { useRef, useState } from 'react';
import { buzz } from '../lib/haptics';
import type { Movie, Venue, WatchItem } from '../types';
import { addMovie, updateMovie, useMovies, type MovieInput } from '../db/movies';
import { putBlob } from '../db/blobs';
import { downloadPoster, type TmdbResult } from '../lib/tmdb';
import { recentPlaces, streamingChoices } from '../lib/places';
import { todayLocal } from '../lib/dates';
import TitleSearch from './TitleSearch';
import FormTicket from './FormTicket';
import DateChips from './DateChips';
import { HeartToggle, RatingInput } from '../components/Rating';
import { attachRuntime } from '../lib/runtimes';

interface Props {
  initial?: Movie;
  /** A film from Want to watch, to start from. */
  wish?: WatchItem;
  onSaved(m: Movie): void;
}

async function attachPoster(movieId: string, posterPath: string) {
  try {
    const posterId = await putBlob(await downloadPoster(posterPath));
    await updateMovie(movieId, { posterId });
  } catch {
    /* no poster: the title card stands in */
  }
}

export default function MovieForm({ initial, wish, onSaved }: Props) {
  const movies = useMovies() ?? [];
  const [title, setTitle] = useState(initial?.title ?? wish?.title ?? '');
  const [picked, setPicked] = useState<TmdbResult | null>(null);
  const [watchedOn, setWatchedOn] = useState(initial?.watchedOn ?? todayLocal());
  const [venue, setVenue] = useState<Venue>(initial?.venue ?? 'theatre');
  const [place, setPlace] = useState(initial?.place ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [rating, setRating] = useState(initial?.rating);
  const [fav, setFav] = useState(initial?.fav ?? false);
  const [rewatch, setRewatch] = useState(initial?.rewatch ?? false);
  const [saving, setSaving] = useState(false);

  const canSave = title.trim() !== '' && place.trim() !== '' && watchedOn !== '' && !saving;
  const chips = venue === 'streaming' ? streamingChoices(movies) : recentPlaces(movies, venue);
  const placeInput = useRef<HTMLInputElement>(null);

  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError('');
    let tmdb: Pick<MovieInput, 'tmdbId' | 'year' | 'posterId'> = {
      tmdbId: initial?.tmdbId,
      year: initial?.year,
      posterId: initial?.posterId,
    };
    if (picked) {
      tmdb = { tmdbId: picked.tmdbId, year: picked.year, posterId: undefined };
    } else if (wish && title.trim() === wish.title) {
      tmdb = { tmdbId: wish.tmdbId, year: wish.year, posterId: wish.posterId };
    } else if (initial && title.trim() !== initial.title) {
      // Title retyped by hand: the old poster no longer matches.
      tmdb = { tmdbId: undefined, year: undefined, posterId: undefined };
    }
    const input: MovieInput = {
      title: title.trim(),
      watchedOn,
      venue,
      place: place.trim(),
      note: note.trim() || undefined,
      rating,
      fav: fav || undefined,
      rewatch: rewatch || undefined,
      ...tmdb,
    };
    let m: Movie;
    try {
      m = initial ? await updateMovie(initial.id, input) : await addMovie(input);
    } catch {
      setError("Couldn't save. Please try again.");
      setSaving(false);
      return;
    }
    // Save first, poster after: weak cinema Wi-Fi must never hold up or lose the entry.
    if (picked?.posterPath) void attachPoster(m.id, picked.posterPath);
    const tmdbId = picked?.tmdbId ?? input.tmdbId;
    if (tmdbId && !m.runtime) void attachRuntime(m.id, tmdbId);
    buzz(15);
    onSaved(m);
  }

  return (
    <form className="form fancy-form" onSubmit={save}>
      <FormTicket
        title={title}
        venue={venue}
        date={watchedOn}
        place={place}
        posterPath={picked?.posterPath}
        posterId={picked ? undefined : initial?.posterId ?? wish?.posterId}
        placeholder="Which movie?"
      />
      <TitleSearch
        value={title}
        placeholder="Search for a movie"
        onType={(v) => {
          setTitle(v);
          setPicked(null);
        }}
        onPick={(r) => {
          setTitle(r.title);
          setPicked(r);
        }}
      />
      <DateChips id="mf-date" label="Date" value={watchedOn} onChange={setWatchedOn} />
      <div className="field">
        <span className="label" id="mf-where">Where</span>
        <div className="venue-cards" role="group" aria-labelledby="mf-where">
          <button type="button" className="venue-card theatre" aria-pressed={venue === 'theatre'} onClick={() => setVenue('theatre')}>
            <span className="venue-icon" aria-hidden="true">🎟️</span>Theatre
          </button>
          <button type="button" className="venue-card streaming" aria-pressed={venue === 'streaming'} onClick={() => setVenue('streaming')}>
            <span className="venue-icon" aria-hidden="true">📺</span>Streaming
          </button>
        </div>
      </div>
      <div className="field">
        <label htmlFor="mf-place" className="label">Place</label>
        <input
          id="mf-place"
          ref={placeInput}
          className="input"
          value={place}
          placeholder={venue === 'theatre' ? 'e.g. PVR' : 'e.g. Netflix'}
          onChange={(e) => setPlace(e.target.value)}
        />
        {chips.length > 0 && (
          <div className={`chips chip-scroll ${venue}`}>
            {chips.map((c) => (
              <button type="button" key={c} className="chip" aria-pressed={place === c} onClick={() => setPlace(c)}>{c}</button>
            ))}
            {venue === 'streaming' && (
              <button
                type="button"
                className="chip"
                onClick={() => {
                  setPlace('');
                  placeInput.current?.focus();
                }}
              >
                Other…
              </button>
            )}
          </div>
        )}
      </div>
      <div className="field">
        <span className="label">Rating</span>
        <div className="rate-row">
          <RatingInput value={rating} onChange={setRating} />
          <HeartToggle on={fav} onChange={setFav} />
        </div>
        <button type="button" className="chip rewatch-chip" aria-pressed={rewatch} onClick={() => setRewatch(!rewatch)}>
          <span aria-hidden="true">🔁</span> Rewatch
        </button>
      </div>
      <div className="field">
        <label htmlFor="mf-note" className="label">Note (optional)</label>
        <textarea id="mf-note" className="input" value={note} rows={3} placeholder="How was it?" onChange={(e) => setNote(e.target.value)} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="save-bar">
        <button className="btn" type="submit" disabled={!canSave}>Save</button>
      </div>
    </form>
  );
}
