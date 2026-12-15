import { movie } from '../test/fixtures';
import { recentPlaces } from './places';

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
