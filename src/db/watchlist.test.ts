import { resetDb } from '../test/resetDb';
import { addWish, listWishes, removeWish } from './watchlist';

beforeEach(resetDb);

test('wishes are listed newest first and removing one hides it', async () => {
  const a = await addWish({ title: 'First wish' });
  await new Promise((r) => setTimeout(r, 2));
  await addWish({ title: 'Second wish', year: 2025, tmdbId: 7 });
  expect((await listWishes()).map((w) => w.title)).toEqual(['Second wish', 'First wish']);
  await removeWish(a.id);
  expect((await listWishes()).map((w) => w.title)).toEqual(['Second wish']);
});
