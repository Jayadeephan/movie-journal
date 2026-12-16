/** Geometry for vision board pieces. A page is a fixed logical canvas;
 * a piece is placed by its centre, scale and rotation (degrees). */

export const PAGE_W = 600;
export const PAGE_H = 800;
/** Natural width of a picture at scale 1. */
export const PICTURE_W = 240;
/** Widest a words sticker gets at scale 1 before it wraps. */
export const WORDS_MAX_W = 280;
export const MIN_SCALE = 0.2;
export const MAX_SCALE = 4;
const SNAP_DEG = 2.5;

export interface Pose { x: number; y: number; scale: number; rotate: number }
export interface Pt { x: number; y: number }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function normaliseDeg(deg: number): number {
  const r = (((deg + 180) % 360) + 360) % 360 - 180;
  return r === -180 ? 180 : r || 0;
}

export function clampPose(p: Pose): Pose {
  return {
    x: clamp(p.x, 0, PAGE_W),
    y: clamp(p.y, 0, PAGE_H),
    scale: clamp(p.scale, MIN_SCALE, MAX_SCALE),
    rotate: normaliseDeg(p.rotate),
  };
}

export function snapRotate(deg: number): number {
  return Math.abs(deg) <= SNAP_DEG ? 0 : deg;
}

export function moveBy(p: Pose, dx: number, dy: number): Pose {
  return clampPose({ ...p, x: p.x + dx, y: p.y + dy });
}

const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
const angle = (a: Pt, b: Pt) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

/** Two fingers moved from (a0, b0) to (a1, b1). */
export function pinch(p: Pose, a0: Pt, b0: Pt, a1: Pt, b1: Pt): Pose {
  const d0 = dist(a0, b0);
  const ratio = d0 > 0 ? dist(a1, b1) / d0 : 1;
  const turn = angle(a1, b1) - angle(a0, b0);
  return clampPose({
    x: p.x + (a1.x + b1.x) / 2 - (a0.x + b0.x) / 2,
    y: p.y + (a1.y + b1.y) / 2 - (a0.y + b0.y) / 2,
    scale: p.scale * ratio,
    rotate: snapRotate(normaliseDeg(p.rotate + turn)),
  });
}

/** The corner handle moved from `from` to `to`; the piece turns and grows around its centre. */
export function handleDrag(p: Pose, from: Pt, to: Pt): Pose {
  const c = { x: p.x, y: p.y };
  const d0 = dist(c, from);
  const ratio = d0 > 0 ? dist(c, to) / d0 : 1;
  const turn = angle(c, to) - angle(c, from);
  return clampPose({ ...p, scale: p.scale * ratio, rotate: snapRotate(normaliseDeg(p.rotate + turn)) });
}

/** Where a newly added piece lands: near the middle, fanned so new pieces don't stack exactly. */
export function newPose(count: number, rand: () => number): Pose {
  const off = ((count % 5) - 2) * 24;
  const rotate = Math.round((rand() * 8 - 4) * 2) / 2;
  return { x: PAGE_W / 2 + off, y: PAGE_H / 2 + off, scale: 1, rotate: rotate || 0 };
}

export function frontZ(zs: number[]): number {
  return zs.length ? Math.max(...zs) + 1 : 0;
}

export function backZ(zs: number[]): number {
  return zs.length ? Math.min(...zs) - 1 : 0;
}
