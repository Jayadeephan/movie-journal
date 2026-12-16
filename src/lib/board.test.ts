import { describe, expect, it } from 'vitest';
import { backZ, frontZ, handleDrag, moveBy, newPose, pinch, snapRotate } from './board';

describe('board geometry', () => {
  it('moveBy keeps the centre on the page', () => {
    const p = moveBy({ x: 590, y: 10, scale: 1, rotate: 0 }, 50, -50);
    expect(p).toEqual({ x: 600, y: 0, scale: 1, rotate: 0 });
  });

  it('pinch doubles and turns', () => {
    const start = { x: 300, y: 400, scale: 1, rotate: 0 };
    const p = pinch(start, { x: 100, y: 100 }, { x: 200, y: 100 }, { x: 100, y: 100 }, { x: 100, y: 300 });
    expect(p.scale).toBeCloseTo(2);
    expect(p.rotate).toBeCloseTo(90);
    // midpoint (150,100) → (100,200): moved by (-50, +100)
    expect(p.x).toBeCloseTo(250);
    expect(p.y).toBeCloseTo(500);
  });

  it('handleDrag scales and rotates around the centre', () => {
    const p = handleDrag({ x: 300, y: 400, scale: 1, rotate: 0 }, { x: 400, y: 400 }, { x: 300, y: 600 });
    expect(p.scale).toBeCloseTo(2);
    expect(p.rotate).toBeCloseTo(90);
    expect(p.x).toBe(300);
    expect(p.y).toBe(400);
  });

  it('small tilts snap straight', () => {
    expect(snapRotate(2)).toBe(0);
    expect(snapRotate(-2.4)).toBe(0);
    expect(snapRotate(3)).toBe(3);
  });

  it('scale stays between 0.2 and 4', () => {
    const start = { x: 300, y: 400, scale: 1, rotate: 0 };
    const a = { x: 300, y: 400 };
    const big = pinch(start, a, { x: 301, y: 400 }, a, { x: 400, y: 400 });
    expect(big.scale).toBe(4);
    const small = pinch(start, a, { x: 1300, y: 400 }, a, { x: 301, y: 400 });
    expect(small.scale).toBe(0.2);
  });

  it('new items fan out from the middle with a small tilt', () => {
    expect(newPose(0, () => 0.5)).toEqual({ x: 252, y: 352, scale: 1, rotate: 0 });
    for (const r of [0, 0.1, 0.37, 0.999]) {
      const p = newPose(3, () => r);
      expect(Math.abs(p.rotate)).toBeLessThanOrEqual(4);
    }
    expect(newPose(3, () => 0.5)).toMatchObject({ x: 324, y: 424 });
  });

  it('front and back layers', () => {
    expect(frontZ([0, 3, 1])).toBe(4);
    expect(backZ([0, 3, 1])).toBe(-1);
    expect(frontZ([])).toBe(0);
    expect(backZ([])).toBe(0);
  });
});
