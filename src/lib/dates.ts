const pad = (n: number) => String(n).padStart(2, '0');

/** Parse YYYY-MM-DD as a local calendar date (never UTC). */
export function parseLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayLocal(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
}

export function weekday(iso: string): string {
  return parseLocal(iso).toLocaleDateString('en-GB', { weekday: 'long' });
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function monthLabel(key: string): string {
  return parseLocal(`${key}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}
