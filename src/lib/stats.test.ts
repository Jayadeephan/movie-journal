import { movie } from '../test/fixtures';
import { yearStats } from './stats';

const sample = [
  movie({ watchedOn: '2026-12-14', venue: 'theatre', place: 'PVR' }),
  movie({ watchedOn: '2026-12-13', venue: 'streaming', place: 'Netflix' }),
  movie({ watchedOn: '2026-12-06', venue: 'theatre', place: 'pvr' }),
  movie({ watchedOn: '2026-12-08', venue: 'streaming', place: 'Prime Video' }),
  movie({ watchedOn: '2025-05-01', venue: 'theatre', place: 'INOX' }),
  movie({ watchedOn: '2026-12-01', venue: 'theatre', place: 'INOX', deletedAt: '2026-12-02T00:00:00Z' }),
];

test('counts films and theatre visits for the year, ignoring deleted', () => {
  expect(yearStats(sample, 2026)).toEqual({ films: 4, inTheatres: 2, topPlace: 'PVR', topCount: 2 });
});

test('topPlace is case-insensitive and keeps the most recent spelling', () => {
  const s = [
    movie({ watchedOn: '2026-03-01', place: 'PVR' }),
    movie({ watchedOn: '2026-04-01', place: 'pvr ' }),
    movie({ watchedOn: '2026-02-01', place: 'Netflix', venue: 'streaming' }),
  ];
  expect(yearStats(s, 2026).topPlace).toBe('pvr');
});

test('tie goes to the most recently used place', () => {
  const s = [
    movie({ watchedOn: '2026-03-01', place: 'PVR' }),
    movie({ watchedOn: '2026-05-01', place: 'Netflix', venue: 'streaming' }),
  ];
  expect(yearStats(s, 2026).topPlace).toBe('Netflix');
});

test('no movies that year → zeros and null', () => {
  expect(yearStats(sample, 2024)).toEqual({ films: 0, inTheatres: 0, topPlace: null, topCount: 0 });
});
