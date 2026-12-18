import { movie, series } from '../test/fixtures';
import type { BoardItem, DiaryEntry } from '../types';
import { boardWords, monthsOf, pickWords, wrappedFacts, wrappedYear, yearDays } from './home';

const ts = '2026-01-01T00:00:00.000Z';
const item = (p: Partial<BoardItem>): BoardItem => ({
  id: 'i', boardId: 'board-2026', page: 0, kind: 'words', x: 0, y: 0, scale: 1, rotate: 0, z: 0, createdAt: ts, updatedAt: ts, ...p,
});
const entry = (p: Partial<DiaryEntry> & { date: string }): DiaryEntry => ({
  id: 'd1', body: 'x', photoIds: [], createdAt: ts, updatedAt: ts, ...p,
});

test('boardWords keeps live words, tidied, in id order', () => {
  const items = [
    item({ id: 'b', text: '  dream\n big ' }),
    item({ id: 'a', text: 'be kind' }),
    item({ id: 'c', text: '   ' }),
    item({ id: 'd', text: 'gone', deletedAt: ts }),
    item({ id: 'e', kind: 'picture', blobId: 'x' }),
  ];
  expect(boardWords(items)).toEqual(['be kind', 'dream big']);
});

test('boardWords skips pieces with no letters, like a lone number', () => {
  const items = [item({ id: 'a', text: '888' }), item({ id: 'b', text: '2026!' }), item({ id: 'c', text: 'read 12 books' }), item({ id: 'd', text: 'நன்றி' })];
  expect(boardWords(items)).toEqual(['read 12 books', 'நன்றி']);
});

test('pickWords is stable for a day and varies across days', () => {
  expect(pickWords([], '2026-12-17')).toBeNull();
  const words = ['one', 'two', 'three', 'four', 'five'];
  expect(pickWords(words, '2026-12-17')).toBe(pickWords(words, '2026-12-17'));
  const seen = new Set<string>();
  for (let d = 1; d <= 30; d++) seen.add(pickWords(words, `2026-11-${String(d).padStart(2, '0')}`)!);
  expect(seen.size).toBeGreaterThanOrEqual(3);
});

test('yearDays merges kinds on one day and skips other years and deleted rows', () => {
  const m = movie({ watchedOn: '2026-03-04', title: 'Salt Road' });
  const d = entry({ date: '2026-03-04' });
  const s = series({ startedOn: '2026-02-01', finishedOn: '2026-02-20', status: 'finished', title: 'Show A' });
  const same = series({ startedOn: '2026-05-05', finishedOn: '2026-05-05', status: 'finished', title: 'Show B' });
  const days = yearDays(2026, [m, movie({ watchedOn: '2026-06-01', deletedAt: ts }), movie({ watchedOn: '2025-03-04' })], [s, same], [d]);
  expect(days.get('2026-03-04')).toEqual({
    kind: 'movie',
    items: [{ kind: 'movie', id: m.id, title: 'Salt Road', place: 'PVR' }, { kind: 'diary', id: 'd1', title: 'Diary entry' }],
  });
  expect(days.get('2026-02-01')?.kind).toBe('series');
  expect(days.get('2026-02-20')?.kind).toBe('series');
  expect(days.get('2026-05-05')?.items).toHaveLength(1);
  expect(days.has('2026-06-01')).toBe(false);
  expect(days.size).toBe(4);
});

test('monthsOf lists every day, leap years included', () => {
  const ms = monthsOf(2026);
  expect(ms).toHaveLength(12);
  expect(ms[0]).toMatchObject({ key: '2026-01', label: 'Jan' });
  expect(ms[1].days).toHaveLength(28);
  expect(ms[11].days.at(-1)).toBe('2026-12-31');
  expect(monthsOf(2028)[1].days).toHaveLength(29);
});

test('wrappedYear is December this year, January last year', () => {
  expect(wrappedYear('2026-12-17')).toBe(2026);
  expect(wrappedYear('2027-01-01')).toBe(2026);
  expect(wrappedYear('2026-11-30')).toBeNull();
  expect(wrappedYear('2027-02-01')).toBeNull();
});

test('wrappedFacts sums up the year', () => {
  const a = movie({ watchedOn: '2026-03-02', title: 'First One' });
  const b = movie({ watchedOn: '2026-03-20' });
  const c = movie({ watchedOn: '2026-05-01', venue: 'streaming', place: 'Netflix', title: 'Last One' });
  const shows = [
    series({ startedOn: '2026-01-01', finishedOn: '2026-02-01', status: 'finished', title: 'Show A', season: 1 }),
    series({ startedOn: '2026-03-01', finishedOn: '2026-04-01', status: 'finished', title: 'show a ', season: 2 }),
    series({ startedOn: '2026-03-01', finishedOn: '2026-04-01', status: 'dropped', title: 'Show B' }),
    series({ startedOn: '2025-03-01', finishedOn: '2025-04-01', status: 'finished', title: 'Show C' }),
  ];
  const f = wrappedFacts(2026, [c, a, b, movie({ watchedOn: '2025-01-01' })], shows);
  expect(f).toMatchObject({
    year: 2026, films: 3, inTheatres: 2, streaming: 1,
    busiest: { month: '2026-03', films: 2 }, topPlace: 'PVR', topCount: 2, shows: 1,
  });
  expect(f.first?.title).toBe('First One');
  expect(f.latest?.title).toBe('Last One');
  expect(wrappedFacts(2027, [a], [])).toMatchObject({ films: 0, busiest: null, first: null, latest: null, shows: 0 });
});

test('wrappedFacts: hours, favourites and the comfort film', () => {
  const a = movie({ watchedOn: '2026-02-01', title: 'Comfy', runtime: 100, tmdbId: 9 });
  const b = movie({ watchedOn: '2026-05-01', title: 'Comfy', runtime: 100, tmdbId: 9, rewatch: true });
  const c = movie({ watchedOn: '2026-06-01', title: 'Loved', runtime: 130, fav: true, rating: 4 });
  const d = movie({ watchedOn: '2026-07-01', title: 'Adored', fav: true, rating: 5 });
  const f = wrappedFacts(2026, [a, b, c, d], []);
  expect(f.minutes).toBe(330);
  expect(f.allTimed).toBe(false);
  expect(f.favourites.map((m) => m.title)).toEqual(['Adored', 'Loved']);
  expect(f.comfort).toMatchObject({ times: 2 });
  expect(f.comfort?.movie.title).toBe('Comfy');
});

test('wrappedFacts: favourites fall back to 4½ stars and up; no comfort film without a repeat', () => {
  const a = movie({ watchedOn: '2026-02-01', title: 'Great', rating: 4.5 });
  const b = movie({ watchedOn: '2026-03-01', title: 'Fine', rating: 3 });
  const f = wrappedFacts(2026, [a, b], []);
  expect(f.favourites.map((m) => m.title)).toEqual(['Great']);
  expect(f.comfort).toBeNull();
  expect(f.minutes).toBe(0);
});

test('wrappedFacts: a single film marked rewatch is the comfort film', () => {
  const a = movie({ watchedOn: '2026-02-01', title: 'Old Friend', rewatch: true });
  expect(wrappedFacts(2026, [a], []).comfort).toMatchObject({ times: 1 });
});

test("yearDays carries that day's diary mood", () => {
  const e: DiaryEntry = { id: 'd9', date: '2026-04-02', body: 'x', photoIds: [], mood: 'great', createdAt: 't', updatedAt: 't' };
  expect(yearDays(2026, [], [], [e]).get('2026-04-02')?.mood).toBe('great');
});
