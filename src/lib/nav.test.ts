import { navDirection } from './nav';

test('going deeper slides forward, coming back slides back, and switching tabs fades', () => {
  expect(navDirection('/movies', '/movies/m1')).toBe('forward');
  expect(navDirection('/movies/m1', '/movies/m1/edit')).toBe('forward');
  expect(navDirection('/movies/m1/edit', '/movies/m1')).toBe('back');
  expect(navDirection('/movies/m1', '/movies')).toBe('back');
  expect(navDirection('/', '/diary/d1')).toBe('forward');
  expect(navDirection('/movies', '/diary')).toBe('fade');
  expect(navDirection('/', '/series')).toBe('fade');
  expect(navDirection('/movies/m1', '/movies/m2')).toBe('fade');
});
