export type NavDirection = 'forward' | 'back' | 'fade';

/** How deep a page sits: "/" and the tabs are 0–1, a movie is 2, its edit page 3. */
function depth(path: string): number {
  return path.split('/').filter(Boolean).length;
}

/** Deeper pages slide in from the right, shallower ones from the left; same-level moves just fade. */
export function navDirection(from: string, to: string): NavDirection {
  const a = Math.max(depth(from), 1);
  const b = Math.max(depth(to), 1);
  if (b > a) return 'forward';
  if (b < a) return 'back';
  return 'fade';
}
