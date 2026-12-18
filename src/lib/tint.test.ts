import { renderHook } from '@testing-library/react';
import { pickTint, useStatusBarTint } from './tint';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const px = (...rgb: [number, number, number][]) => new Uint8ClampedArray(rgb.flatMap(([r, g, b]) => [r, g, b, 255]));

test('picks the strong colour and ignores near-black and near-white', () => {
  const data = px([10, 10, 10], [250, 250, 250], [200, 40, 40], [210, 50, 30], [5, 5, 5]);
  const t = pickTint(data)!;
  const [r, g, b] = rgb(t);
  expect(r).toBeGreaterThan(150);
  expect(g).toBeLessThan(80);
  expect(b).toBeLessThan(80);
});

test('a grey poster has no tint', () => {
  expect(pickTint(px([120, 120, 120], [128, 128, 128], [60, 60, 60]))).toBeUndefined();
});

test('the tint is kept mid-dark so text on top stays readable', () => {
  const [r, g, b] = rgb(pickTint(px([255, 230, 120], [250, 220, 100]))!);
  expect(Math.max(r, g, b)).toBeLessThanOrEqual(200);
});

test('the status bar takes the tint while the page is open, then goes back', () => {
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = '#2a0d12';
  document.head.append(meta);
  const { unmount } = renderHook(() => useStatusBarTint('#803020'));
  expect(meta.content).toBe('#803020');
  unmount();
  expect(meta.content).toBe('#2a0d12');
  meta.remove();
});
