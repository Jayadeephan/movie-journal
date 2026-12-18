import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { addWish, updateWish } from '../db/watchlist';
import { putBlob } from '../db/blobs';
import { downloadPoster, type TmdbResult } from '../lib/tmdb';
import { buzz } from '../lib/haptics';
import TitleSearch from './TitleSearch';
import FormTicket from './FormTicket';

async function attachPoster(id: string, posterPath: string) {
  try {
    await updateWish(id, { posterId: await putBlob(await downloadPoster(posterPath)) });
  } catch {
    /* no poster: the title card stands in */
  }
}

/** Save a film she wants to see. Search fills the poster; a typed title is fine too. */
export default function AddWishScreen() {
  const nav = useNavigate();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<TmdbResult | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    const w = await addWish({ title: title.trim(), year: picked?.year, tmdbId: picked?.tmdbId });
    if (picked?.posterPath) void attachPoster(w.id, picked.posterPath);
    buzz(12);
    nav('/movies', { replace: true });
  }

  return (
    <section className="screen narrow">
      <Link to="/movies" className="back">← Movies</Link>
      <h1>Want to watch</h1>
      <form className="form fancy-form" onSubmit={save}>
        <FormTicket title={title} venue="streaming" date="" place="" posterPath={picked?.posterPath} placeholder="Which movie?" kicker="Want to watch" stub={['Someday soon', 'On the list']} />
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
        <div className="save-bar">
          <button className="btn" type="submit" disabled={!title.trim() || saving}>Add to Want to watch</button>
        </div>
      </form>
    </section>
  );
}
