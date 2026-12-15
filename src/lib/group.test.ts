import { movie } from '../test/fixtures';
import { groupByMonth } from './group';

test('months newest first, deleted excluded, newest watch first within a month', () => {
  const a = movie({ watchedOn: '2026-11-20' });
  const b = movie({ watchedOn: '2026-12-03' });
  const c = movie({ watchedOn: '2026-12-14' });
  const d = movie({ watchedOn: '2026-12-10', deletedAt: '2026-12-11T00:00:00Z' });
  const g = groupByMonth([a, b, c, d]);
  expect(g.map((x) => x.key)).toEqual(['2026-12', '2026-11']);
  expect(g[0].label).toBe('December 2026');
  expect(g[0].items.map((m) => m.id)).toEqual([c.id, b.id]);
  expect(g[1].items).toEqual([a]);
});

test('same day: later-created first', () => {
  const a = movie({ watchedOn: '2026-12-14', createdAt: '2026-12-14T10:00:00Z' });
  const b = movie({ watchedOn: '2026-12-14', createdAt: '2026-12-14T20:00:00Z' });
  expect(groupByMonth([a, b])[0].items.map((m) => m.id)).toEqual([b.id, a.id]);
});

test('Tamil titles and long notes group like any other', () => {
  const t = movie({ watchedOn: '2026-12-01', title: 'காதல் எக்ஸ்பிரஸ்', note: 'x'.repeat(300) });
  expect(groupByMonth([t])[0].items[0].title).toBe('காதல் எக்ஸ்பிரஸ்');
});
