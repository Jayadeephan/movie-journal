import { useLocation } from 'react-router-dom';

/** Link state for detail pages opened from Home, so their back link returns to Home. */
export const FROM_HOME = { from: 'home' } as const;

/** Where a detail page's back link goes: Home if that's where she came from, else the page's own tab. */
export function useBackTo(to: string, label: string): { to: string; label: string } {
  const from = (useLocation().state as { from?: string } | null)?.from;
  return from === 'home' ? { to: '/', label: 'Home' } : { to, label };
}
