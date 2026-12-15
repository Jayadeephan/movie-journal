import { useRef, useState } from 'react';
import type { Series, SeriesStatus } from '../types';
import { addSeries, updateSeries, useSeries, type SeriesInput } from '../db/series';
import { putBlob } from '../db/blobs';
import { downloadPoster, searchSeries, type TmdbResult } from '../lib/tmdb';
import { recentSeriesPlaces, serviceChoices } from '../lib/places';
import { todayLocal } from '../lib/dates';
import TitleSearch from '../movies/TitleSearch';

interface Props {
  initial?: Series;
  onSaved(s: Series): void;
}

async function attachPoster(id: string, posterPath: string) {
  try {
    const posterId = await putBlob(await downloadPoster(posterPath));
    await updateSeries(id, { posterId });
  } catch {
    /* no poster: the title card stands in */
  }
}

/** Whole numbers 1–99 only; anything else means "no season". */
export function parseSeason(v: string): number | undefined {
  if (!/^\d{1,2}$/.test(v.trim())) return undefined;
  const n = Number(v.trim());
  return n >= 1 ? n : undefined;
}

const STATUSES: { value: SeriesStatus; label: string }[] = [
  { value: 'watching', label: 'Watching' },
  { value: 'finished', label: 'Finished' },
  { value: 'dropped', label: 'Dropped' },
];

export default function SeriesForm({ initial, onSaved }: Props) {
  const all = useSeries() ?? [];
  const [title, setTitle] = useState(initial?.title ?? '');
  const [picked, setPicked] = useState<TmdbResult | null>(null);
  const [season, setSeason] = useState(initial?.season ? String(initial.season) : '');
  const [place, setPlace] = useState(initial?.place ?? '');
  const [startedOn, setStartedOn] = useState(initial?.startedOn ?? todayLocal());
  const [status, setStatus] = useState<SeriesStatus>(initial?.status ?? 'watching');
  const [finishedOn, setFinishedOn] = useState(initial?.finishedOn ?? todayLocal());
  const [note, setNote] = useState(initial?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const placeInput = useRef<HTMLInputElement>(null);

  const ended = status !== 'watching';
  const chips = serviceChoices(recentSeriesPlaces(all));
  const canSave = title.trim() !== '' && place.trim() !== '' && startedOn !== '' && (!ended || finishedOn !== '') && !saving;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    if (ended && finishedOn < startedOn) {
      setError("The finish date can't be before the start date");
      return;
    }
    setSaving(true);
    setError('');
    let tmdb: Pick<SeriesInput, 'tmdbId' | 'year' | 'posterId'> = { tmdbId: initial?.tmdbId, year: initial?.year, posterId: initial?.posterId };
    if (picked) tmdb = { tmdbId: picked.tmdbId, year: picked.year, posterId: undefined };
    else if (initial && title.trim() !== initial.title) tmdb = { tmdbId: undefined, year: undefined, posterId: undefined };
    const input: SeriesInput = {
      title: title.trim(),
      season: parseSeason(season),
      place: place.trim(),
      startedOn,
      status,
      finishedOn: ended ? finishedOn : undefined,
      note: note.trim() || undefined,
      ...tmdb,
    };
    let s: Series;
    try {
      s = initial ? await updateSeries(initial.id, input) : await addSeries(input);
    } catch {
      setError("Couldn't save. Please try again.");
      setSaving(false);
      return;
    }
    if (picked?.posterPath) void attachPoster(s.id, picked.posterPath);
    onSaved(s);
  }

  return (
    <form className="form" onSubmit={save}>
      <TitleSearch
        value={title}
        search={searchSeries}
        listLabel="Matching shows"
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
        <label htmlFor="sf-season" className="label">Season</label>
        <input id="sf-season" className="input season-input" inputMode="numeric" placeholder="Leave empty for a miniseries" value={season} onChange={(e) => setSeason(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="sf-place" className="label">Service</label>
        <input id="sf-place" ref={placeInput} className="input" value={place} placeholder="e.g. Netflix" onChange={(e) => setPlace(e.target.value)} />
        <div className="chips streaming">
          {chips.map((c) => (
            <button type="button" key={c} className="chip" aria-pressed={place === c} onClick={() => setPlace(c)}>{c}</button>
          ))}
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
        </div>
      </div>
      <div className="field">
        <label htmlFor="sf-start" className="label">Started</label>
        <input id="sf-start" className="input" type="date" value={startedOn} max="9999-12-31" onChange={(e) => setStartedOn(e.target.value)} />
      </div>
      <div className="field">
        <span className="label" id="sf-status">Status</span>
        <div className="seg seg-3" role="group" aria-labelledby="sf-status">
          {STATUSES.map((s) => (
            <button type="button" key={s.value} className={s.value} aria-pressed={status === s.value} onClick={() => setStatus(s.value)}>{s.label}</button>
          ))}
        </div>
      </div>
      {ended && (
        <div className="field">
          <label htmlFor="sf-end" className="label">{status === 'dropped' ? 'Stopped on' : 'Finished on'}</label>
          <input id="sf-end" className="input" type="date" value={finishedOn} max="9999-12-31" onChange={(e) => setFinishedOn(e.target.value)} />
        </div>
      )}
      <div className="field">
        <label htmlFor="sf-note" className="label">Note (optional)</label>
        <textarea id="sf-note" className="input" value={note} rows={3} onChange={(e) => setNote(e.target.value)} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" type="submit" disabled={!canSave}>Save</button>
    </form>
  );
}
