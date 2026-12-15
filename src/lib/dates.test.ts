import { beforeAll } from 'vitest';
import { formatDate, monthKey, monthLabel, todayLocal, weekday } from './dates';

beforeAll(() => {
  process.env.TZ = 'Asia/Kolkata';
});

test('todayLocal uses the local (IST) date, not UTC', () => {
  expect(todayLocal(new Date('2026-12-15T18:45:00Z'))).toBe('2026-12-16'); // 00:15 IST
  expect(todayLocal(new Date('2026-12-15T10:00:00Z'))).toBe('2026-12-15');
});

test('formatDate shows DD-MM-YYYY', () => {
  expect(formatDate('2026-12-12')).toBe('12-12-2026');
  expect(formatDate('2026-01-05')).toBe('05-01-2026');
});

test('weekday parses as a local date', () => {
  expect(weekday('2026-12-12')).toBe('Saturday');
  expect(weekday('2026-12-01')).toBe('Tuesday');
});

test('month key and label', () => {
  expect(monthKey('2026-12-12')).toBe('2026-12');
  expect(monthLabel('2026-12')).toBe('December 2026');
});
