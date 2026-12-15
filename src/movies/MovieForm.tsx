import { useState } from 'react';
import type { Movie, Venue } from '../types';
import { addMovie, updateMovie, useMovies, type MovieInput } from '../db/movies';
import { putBlob } from '../db/blobs';
import { downloadPoster, type TmdbResult } from '../lib/tmdb';
import { recentPlaces } from '../lib/places';
import { todayLocal } from '../lib/dates';
import TitleSearch from './TitleSearch';

interface Props {
  initial?: Movie;
  onSaved(m: Movie): void;
}

export default function MovieForm({ initial, onSaved }: Props) {
  const movies = useMovies() ?? [];
  const [title, setTitle] = useState(initial?.title ?? '');
  const [picked, setPicked] = useState<TmdbResult | null>(null);
  const [watchedOn, setWatchedOn] = useState(initial?.watchedOn ?? todayLocal());
  const [venue, setVenue] = useState<Venue>(initial?.venue ?? 'theatre');
  const [place, setPlace] = useState(initial?.place ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [saving, setSaving] = useState(false);

  const canSave = title.trim() !== '' && place.trim() !== '' && watchedOn !== '' && !saving;
  const chips = recentPlaces(movies, venue);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    let tmdb: Pick<MovieInput, 'tmdbId' | 'year' | 'posterId'> = {
      tmdbId: initial?.tmdbId,
      year: initial?.year,
      posterId: initial?.posterId,
    };
    if (picked) {
      tmdb = { tmdbId: picked.tmdbId, year: picked.year, posterId: undefined };
      if (picked.posterPath) {
        try {
          tmdb.posterId = await putBlob(await downloadPoster(picked.posterPath));
        } catch {
          /* no poster: the title card stands in */
        }
      }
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
      ...tmdb,
    };
    const m = initial ? await updateMovie(initial.id, input) : await addMovie(input);
    onSaved(m);
  }

  return (
    <form className="form" onSubmit={save}>
      <TitleSearch
        value={title}
        onType={(v) => {
          setTitle(v);
          setPicked(null);
        }}
        onPick={(r) => {
          setTitle(r.title);
          setPicked(r);
        }}
      />
      <div className="field">
        <label htmlFor="mf-date" className="label">Date</label>
        <input id="mf-date" className="input" type="date" value={watchedOn} max="9999-12-31" onChange={(e) => setWatchedOn(e.target.value)} />
      </div>
      <div className="field">
        <span className="label" id="mf-where">Where</span>
        <div className="seg" role="group" aria-labelledby="mf-where">
          <button type="button" className="theatre" aria-pressed={venue === 'theatre'} onClick={() => setVenue('theatre')}>Theatre</button>
          <button type="button" className="streaming" aria-pressed={venue === 'streaming'} onClick={() => setVenue('streaming')}>Streaming</button>
        </div>
      </div>
      <div className="field">
        <label htmlFor="mf-place" className="label">Place</label>
        <input
          id="mf-place"
          className="input"
          value={place}
          placeholder={venue === 'theatre' ? 'e.g. PVR' : 'e.g. Netflix'}
          onChange={(e) => setPlace(e.target.value)}
        />
        {chips.length > 0 && (
          <div className="chips">
            {chips.map((c) => (
              <button type="button" key={c} className="chip" onClick={() => setPlace(c)}>{c}</button>
            ))}
          </div>
        )}
      </div>
      <div className="field">
        <label htmlFor="mf-note" className="label">Note (optional)</label>
        <textarea id="mf-note" className="input" value={note} rows={3} onChange={(e) => setNote(e.target.value)} />
      </div>
      <button className="btn" type="submit" disabled={!canSave}>Save</button>
    </form>
  );
}
