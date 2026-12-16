import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { BoardItem } from '../types';
import { updateItem } from '../db/boards';
import { PAGE_W, handleDrag, moveBy, pinch, type Pose, type Pt } from '../lib/board';

type Gesture =
  | { kind: 'move'; start: Pose; id: number; p0: Pt }
  | { kind: 'pinch'; start: Pose; a: number; b: number; a0: Pt; b0: Pt }
  | { kind: 'handle'; start: Pose; id: number; from: Pt };

const NUDGE = 5;
const poseOf = (i: BoardItem): Pose => ({ x: i.x, y: i.y, scale: i.scale, rotate: i.rotate });

/** Where a pointer is, in page units, using the page canvas it sits on. */
function toPage(e: PointerEvent<HTMLElement>): Pt {
  const r = e.currentTarget.closest('.page-canvas')?.getBoundingClientRect();
  const k = r && r.width > 0 ? r.width / PAGE_W : 1;
  return { x: (e.clientX - (r?.left ?? 0)) / k, y: (e.clientY - (r?.top ?? 0)) / k };
}

function capture(e: PointerEvent<HTMLElement>) {
  try {
    e.currentTarget.setPointerCapture?.(e.pointerId);
  } catch {
    // Some browsers refuse capture for synthetic or already-released pointers; dragging still works.
  }
}

/**
 * Drag to move, two fingers to pinch and twist, the corner handle to resize and turn.
 * The piece follows a draft pose while a gesture runs and is saved once when the last finger lifts.
 */
export function useItemGestures(item: BoardItem, onSelect: () => void, onDelete: () => void) {
  const [draft, setDraft] = useState<Pose | null>(null);
  const latest = useRef<Pose | null>(null);
  const dirty = useRef(false);
  const pts = useRef(new Map<number, Pt>());
  const g = useRef<Gesture | null>(null);

  // Once the saved piece changes, it is the truth again.
  useEffect(() => {
    latest.current = null;
    setDraft(null);
  }, [item.updatedAt]);

  const current = () => latest.current ?? poseOf(item);
  const show = (p: Pose) => {
    latest.current = p;
    dirty.current = true;
    setDraft(p);
  };
  const save = (p: Pose) => {
    updateItem(item.id, p).catch(() => {
      latest.current = null;
      setDraft(null);
    });
  };

  const begin = () => {
    const start = current();
    const ids = [...pts.current.keys()];
    if (ids.length >= 2) {
      const [a, b] = ids;
      g.current = { kind: 'pinch', start, a, b, a0: pts.current.get(a)!, b0: pts.current.get(b)! };
    } else if (ids.length === 1) {
      g.current = { kind: 'move', start, id: ids[0], p0: pts.current.get(ids[0])! };
    } else {
      g.current = null;
    }
  };

  const end = () => {
    g.current = null;
    if (dirty.current && latest.current) save(latest.current);
    dirty.current = false;
  };

  const move = (e: PointerEvent<HTMLElement>) => {
    if (!pts.current.has(e.pointerId)) return;
    const p = toPage(e);
    pts.current.set(e.pointerId, p);
    const s = g.current;
    if (!s) return;
    if (s.kind === 'move' && s.id === e.pointerId) show(moveBy(s.start, p.x - s.p0.x, p.y - s.p0.y));
    if (s.kind === 'handle' && s.id === e.pointerId) show(handleDrag(s.start, s.from, p));
    if (s.kind === 'pinch') show(pinch(s.start, s.a0, s.b0, pts.current.get(s.a)!, pts.current.get(s.b)!));
  };

  const lift = (e: PointerEvent<HTMLElement>) => {
    if (!pts.current.delete(e.pointerId)) return;
    if (pts.current.size === 0) end();
    else if (g.current?.kind !== 'handle') begin();
  };

  const face = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      onSelect();
      if (g.current?.kind === 'handle') return;
      capture(e);
      pts.current.set(e.pointerId, toPage(e));
      begin();
    },
    onPointerMove: move,
    onPointerUp: lift,
    onPointerCancel: lift,
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      const d: Record<string, [number, number]> = {
        ArrowLeft: [-NUDGE, 0], ArrowRight: [NUDGE, 0], ArrowUp: [0, -NUDGE], ArrowDown: [0, NUDGE],
      };
      if (d[e.key]) {
        e.preventDefault();
        onSelect();
        const p = moveBy(current(), ...d[e.key]);
        latest.current = p;
        setDraft(p);
        save(p);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onDelete();
      }
    },
  };

  const handle = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      e.stopPropagation();
      capture(e);
      pts.current.clear();
      pts.current.set(e.pointerId, toPage(e));
      g.current = { kind: 'handle', start: current(), id: e.pointerId, from: toPage(e) };
    },
    onPointerMove: move,
    onPointerUp: lift,
    onPointerCancel: lift,
  };

  return { pose: draft ?? poseOf(item), face, handle };
}
