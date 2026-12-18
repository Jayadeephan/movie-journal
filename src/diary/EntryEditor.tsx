import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useBackTo } from '../lib/backTo';
import { addEntry, getEntry, restoreEntry, softDeleteEntry, updateEntry, type EntryInput } from '../db/diary';
import { useMovies } from '../db/movies';
import { putBlob } from '../db/blobs';
import { compressImage } from '../lib/image';
import { todayLocal } from '../lib/dates';
import { useUndoToast } from '../components/toast';
import LinkPicker from './LinkPicker';
import { useSeries } from '../db/series';
import { seasonLabel } from '../lib/series';
import PhotoStrip from './PhotoStrip';
import { MOODS, promptFor } from '../lib/mood';
import { buzz } from '../lib/haptics';

const MAX_PHOTOS = 4;
const SAVE_AFTER_MS = 800;

type Draft = Pick<EntryInput, 'date' | 'body' | 'photoIds' | 'mood'> & { title: string; movieId?: string; seriesId?: string };

export default function EntryEditor() {
  const back = useBackTo('/diary', 'Diary');
  const { id: routeId } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const undo = useUndoToast();
  const movies = useMovies() ?? [];
  const allSeries = useSeries() ?? [];

  const [draft, setDraft] = useState<Draft>({
    date: todayLocal(),
    title: '',
    body: '',
    photoIds: [],
    movieId: params.get('movie') ?? undefined,
    seriesId: params.get('movie') ? undefined : params.get('series') ?? undefined,
  });
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(routeId ? 'loading' : 'ready');
  const [savedId, setSavedId] = useState<string | undefined>(routeId);
  const [picking, setPicking] = useState(false);
  const [photoMsg, setPhotoMsg] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);

  const latest = useRef(draft);
  latest.current = draft;
  const idRef = useRef<string | undefined>(routeId);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!routeId) return;
    getEntry(routeId).then((e) => {
      if (!e || e.deletedAt) return setStatus('missing');
      setDraft({ date: e.date, title: e.title ?? '', body: e.body, photoIds: e.photoIds, movieId: e.movieId, seriesId: e.seriesId, mood: e.mood });
      setStatus('ready');
    });
  }, [routeId]);

  // Saves run one after another, so a slow first save can never create the entry twice.
  // A failed save keeps the draft dirty and the chain alive, so the next save retries it.
  const save = () => {
    chain.current = chain.current.then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      const d = latest.current;
      const input: EntryInput = { date: d.date, title: d.title.trim() || undefined, body: d.body, photoIds: d.photoIds, movieId: d.movieId, seriesId: d.seriesId, mood: d.mood };
      try {
        if (idRef.current) {
          await updateEntry(idRef.current, input);
        } else if (d.title.trim() || d.body.trim() || d.photoIds.length) {
          const e = await addEntry(input);
          idRef.current = e.id;
          setSavedId(e.id);
        }
        setSaveFailed(false);
      } catch {
        dirty.current = true;
        setSaveFailed(true);
      }
    });
    return chain.current;
  };

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      void save();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  function change(patch: Partial<Draft>) {
    setDraft((d) => {
      const next = { ...d, ...patch };
      latest.current = next;
      return next;
    });
    dirty.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files];
    const room = MAX_PHOTOS - latest.current.photoIds.length;
    setPhotoMsg(list.length > room ? 'Up to 4 photos per entry' : '');
    const ids: string[] = [];
    for (const f of list.slice(0, Math.max(room, 0))) {
      try {
        ids.push(await putBlob(await compressImage(f)));
      } catch {
        setPhotoMsg("One photo couldn't be read. Try another.");
      }
    }
    if (ids.length) change({ photoIds: [...latest.current.photoIds, ...ids] });
  }

  async function remove() {
    clearTimeout(timer.current);
    await save();
    const id = idRef.current;
    if (id) {
      await softDeleteEntry(id);
      undo('Entry removed', () => void restoreEntry(id));
    }
    nav('/diary', { replace: true });
  }

  if (status === 'loading') return null;
  if (status === 'missing') {
    return (
      <section className="screen empty">
        <p>This entry isn't here anymore.</p>
        <Link to="/diary" className="btn ghost">Back to diary</Link>
      </section>
    );
  }

  const linkedMovie = movies.find((m) => m.id === draft.movieId);
  const linkedSeries = allSeries.find((s) => s.id === draft.seriesId);
  const linked = linkedMovie
    ? linkedMovie.title
    : linkedSeries
      ? [linkedSeries.title, seasonLabel(linkedSeries)].filter(Boolean).join(' · ')
      : null;

  return (
    <section className="screen narrow">
      <div className="editor-bar">
        <Link to={back.to} className="back">← {back.label}</Link>
        <Link to="/diary" className="btn">Done</Link>
      </div>
      <div className="field">
        <label htmlFor="de-date" className="label">Date</label>
        <input id="de-date" type="date" className="input" value={draft.date} max="9999-12-31" onChange={(e) => e.target.value && change({ date: e.target.value })} />
      </div>
      <div className="mood-row" role="group" aria-label="Mood">
        {MOODS.map((m) => (
          <button
            key={m.value}
            type="button"
            className="mood-btn"
            aria-label={m.label}
            aria-pressed={draft.mood === m.value}
            onClick={() => {
              buzz(8);
              change({ mood: draft.mood === m.value ? undefined : m.value });
            }}
          >
            <span aria-hidden="true">{m.emoji}</span>
          </button>
        ))}
      </div>
      <input
        aria-label="Title (optional)"
        className="input title-input"
        placeholder="Title (optional)"
        value={draft.title}
        onChange={(e) => change({ title: e.target.value })}
      />
      <textarea
        aria-label="Write"
        className="input page"
        placeholder={promptFor(draft.date)}
        value={draft.body}
        onChange={(e) => change({ body: e.target.value })}
      />

      {linked ? (
        <div className="linked-chip">
          <span>{linked}</span>
          <button type="button" className="chip" onClick={() => change({ movieId: undefined, seriesId: undefined })}>Remove link</button>
        </div>
      ) : picking ? (
        <LinkPicker
          onPick={(link) => {
            change({ movieId: link.movieId, seriesId: link.seriesId });
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}

      {saveFailed && <p className="error" role="alert">Couldn't save just now. Your words are still here.</p>}
      <PhotoStrip ids={draft.photoIds} onRemove={(id) => change({ photoIds: draft.photoIds.filter((p) => p !== id) })} />
      {photoMsg && <p className="sub" role="note">{photoMsg}</p>}

      <div className="actions">
        {!linked && !picking && (
          <button type="button" className="btn ghost" onClick={() => setPicking(true)}>Link a movie or series</button>
        )}
        <label className="btn ghost file-btn">
          Add photos
          <input type="file" accept="image/*" multiple onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} />
        </label>
        {savedId && <button type="button" className="btn danger" onClick={remove}>Delete</button>}
      </div>
    </section>
  );
}
