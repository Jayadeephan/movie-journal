import { movie, series } from '../test/fixtures';
import { recentPlaces, recentSeriesPlaces, serviceChoices } from './places';

const sample = [
  movie({ watchedOn: '2026-12-14', venue: 'theatre', place: 'PVR' }),
  movie({ watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' }),
  movie({ watchedOn: '2026-12-08', venue: 'streaming', place: 'Prime Video' }),
  movie({ watchedOn: '2026-12-03', venue: 'streaming', place: 'netflix' }),
];

test('distinct, most recent first, filtered by venue', () => {
  expect(recentPlaces(sample, 'streaming')).toEqual(['Netflix', 'Prime Video']);
  expect(recentPlaces(sample, 'theatre')).toEqual(['PVR']);
});

test('limited to max and skips deleted', () => {
  const many = Array.from({ length: 9 }, (_, i) =>
    movie({ watchedOn: `2026-11-${String(i + 10)}`, place: `Hall ${i}` }),
  );
  many.push(movie({ watchedOn: '2026-12-31', place: 'Gone', deletedAt: '2026-12-31T00:00:00Z' }));
  const r = recentPlaces(many, 'theatre');
  expect(r).toHaveLength(6);
  expect(r[0]).toBe('Hall 8');
  expect(r).not.toContain('Gone');
});

test('streaming choices: her recent services first, then the usual Indian services, no duplicates', async () => {
  const { streamingChoices, STREAMING_SERVICES } = await import('./places');
  const mine = [
    movie({ watchedOn: '2026-12-14', venue: 'streaming', place: 'MUBI' }),
    movie({ watchedOn: '2026-12-10', venue: 'streaming', place: 'netflix' }),
  ];
  const c = streamingChoices(mine);
  expect(c.slice(0, 2)).toEqual(['MUBI', 'netflix']);
  expect(c.filter((x) => x.toLowerCase() === 'netflix')).toHaveLength(1);
  for (const s of STREAMING_SERVICES.filter((s) => s !== 'Netflix')) expect(c).toContain(s);
  expect(streamingChoices([])).toEqual(STREAMING_SERVICES);
});

test('serviceChoices puts her own spelling first', () => {
  const c = serviceChoices(['netflix', 'Aha']);
  expect(c.slice(0, 3)).toEqual(['netflix', 'Aha', 'Prime Video']);
  expect(c.filter((x) => x.toLowerCase() === 'netflix')).toHaveLength(1);
  expect(c.filter((x) => x.toLowerCase() === 'aha')).toHaveLength(1);
});

test('recentSeriesPlaces: newest start first, deduped, skips deleted', () => {
  const list = [
    series({ startedOn: '2026-10-01', place: 'Netflix' }),
    series({ startedOn: '2026-12-01', place: 'Prime Video' }),
    series({ startedOn: '2026-11-01', place: 'netflix' }),
    series({ startedOn: '2026-12-05', place: 'ZEE5', deletedAt: '2026-12-06T00:00:00Z' }),
  ];
  expect(recentSeriesPlaces(list)).toEqual(['Prime Video', 'netflix']);
});
