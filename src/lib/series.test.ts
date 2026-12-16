import { series } from '../test/fixtures';
import { finishedByMonth, seasonLabel, seriesRecapLine, watchingNow } from './series';

test('watchingNow keeps only watching, newest first', () => {
  const list = [
    series({ startedOn: '2026-11-01', title: 'Older' }),
    series({ startedOn: '2026-12-01', title: 'Newer' }),
    series({ startedOn: '2026-12-05', title: 'Done', status: 'finished', finishedOn: '2026-12-10' }),
    series({ startedOn: '2026-12-06', title: 'Gone', deletedAt: '2026-12-07T00:00:00Z' }),
  ];
  expect(watchingNow(list).map((s) => s.title)).toEqual(['Newer', 'Older']);
});

test('finishedByMonth groups finished and dropped by finish month', () => {
  const list = [
    series({ startedOn: '2026-10-01', title: 'A', status: 'finished', finishedOn: '2026-11-20' }),
    series({ startedOn: '2026-11-01', title: 'B', status: 'dropped', finishedOn: '2026-12-02' }),
    series({ startedOn: '2026-11-05', title: 'C', status: 'finished', finishedOn: '2026-12-09' }),
    series({ startedOn: '2026-12-01', title: 'Watching' }),
  ];
  expect(finishedByMonth(list).map((g) => [g.key, g.items.map((s) => s.title)])).toEqual([
    ['2026-12', ['C', 'B']],
    ['2026-11', ['A']],
  ]);
});

test('seriesRecapLine counts shows and names the usual service', () => {
  const done = (place: string, status: 'finished' | 'dropped' = 'finished', title?: string) =>
    series({ startedOn: '2026-12-01', finishedOn: '2026-12-10', status, place, ...(title ? { title } : {}) });
  expect(seriesRecapLine([done('Netflix'), done('Netflix'), done('Prime Video'), done('ZEE5', 'dropped')])).toBe('3 shows · mostly Netflix');
  expect(seriesRecapLine([done('Netflix')])).toBe('1 show');
  expect(seriesRecapLine([done('Netflix'), done('ZEE5')])).toBe('2 shows');
});

test('two seasons of the same show count as one show', () => {
  const done = (title: string, place: string) =>
    series({ title, startedOn: '2026-12-01', finishedOn: '2026-12-10', status: 'finished', place });
  expect(seriesRecapLine([done('Bridgerton', 'Netflix'), done('bridgerton ', 'Netflix'), done('Gullak', 'SonyLIV')])).toBe('2 shows');
  expect(seriesRecapLine([done('Bridgerton', 'Netflix'), done('Bridgerton', 'Netflix')])).toBe('1 show');
});

test('seasonLabel without a season is empty', () => {
  expect(seasonLabel(series({ startedOn: '2026-12-01', season: 3 }))).toBe('Season 3');
  expect(seasonLabel(series({ startedOn: '2026-12-01' }))).toBe('');
});
