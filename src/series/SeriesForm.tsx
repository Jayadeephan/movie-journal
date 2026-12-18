import { useRef, useState } from 'react';
import { buzz } from '../lib/haptics';
import { HeartToggle, RatingInput } from '../components/Rating';
import type { Series, SeriesStatus } from '../types';
import { addSeries, updateSeries, useSeries, type SeriesInput } from '../db/series';
import { putBlob } from '../db/blobs';
import { downloadPoster, searchSeries, type TmdbResult } from '../lib/tmdb';
import { recentSeriesPlaces, serviceChoices } from '../lib/places';
import { todayLocal } from '../lib/dates';
import TitleSearch from '../movies/TitleSearch';
import FormTicket from '../movies/FormTicket';
import DateChips from '../movies/DateChips';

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
  const [rating, setRating] = useState(initial?.rating);
  const [fav, setFav] = useState(initial?.fav ?? false);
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
      rating,
      fav: fav || undefined,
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
    buzz(15);
    onSaved(s);
  }

  const seasonNo = parseSeason(season);
  return (
    <form className="form fancy-form" onSubmit={save}>
      <FormTicket
        title={title}
        venue="streaming"
        date={startedOn}
        place={place}
        extra={seasonNo ? `Season ${seasonNo}` : undefined}
        posterPath={picked?.posterPath}
        posterId={picked ? undefined : initial?.posterId}
        placeholder="Which show?"
      />
      <TitleSearch
        value={title}
        search={searchSeries}
        listLabel="Matching shows"
        placeholder="Search for a show"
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
        <input id="sf-season" className="input season-input" inputMode="numeric" placeholder="Empty for a miniseries" value={season} onChange={(e) => setSeason(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="sf-place" className="label">Service</label>
        <input id="sf-place" ref={placeInput} className="input" value={place} placeholder="e.g. Netflix" onChange={(e) => setPlace(e.target.value)} />
        <div className="chips chip-scroll streaming">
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
      <DateChips id="sf-start" label="Started" value={startedOn} onChange={setStartedOn} />
      <div className="field">
        <span className="label" id="sf-status">Status</span>
        <div className="seg seg-3 status-seg" role="group" aria-labelledby="sf-status">
          {STATUSES.map((s) => (
            <button type="button" key={s.value} className={s.value} aria-pressed={status === s.value} onClick={() => setStatus(s.value)}>{s.label}</button>
          ))}
        </div>
      </div>
      {ended && (
        <DateChips id="sf-end" label={status === 'dropped' ? 'Stopped on' : 'Finished on'} value={finishedOn} onChange={setFinishedOn} />
      )}
      <div className="field">
        <span className="label">Rating</span>
        <div className="rate-row">
          <RatingInput value={rating} onChange={setRating} />
          <HeartToggle on={fav} onChange={setFav} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="sf-note" className="label">Note (optional)</label>
        <textarea id="sf-note" className="input" value={note} rows={3} placeholder="How is it so far?" onChange={(e) => setNote(e.target.value)} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="save-bar">
        <button className="btn" type="submit" disabled={!canSave}>Save</button>
      </div>
    </form>
  );
}
