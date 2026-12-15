const KEY = 'mj-pin';

async function hash(salt: string, pin: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pin));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function read(): { salt: string; hash: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return v && typeof v.salt === 'string' && typeof v.hash === 'string' ? v : null;
  } catch {
    return null;
  }
}

export function hasPin(): boolean {
  return read() !== null;
}

/** A casual lock, not encryption: it keeps a borrowed phone from opening the journal. */
export async function setPin(pin: string): Promise<void> {
  if (!/^\d{4,6}$/.test(pin)) throw new Error('Use 4 to 6 digits');
  const salt = crypto.randomUUID();
  localStorage.setItem(KEY, JSON.stringify({ salt, hash: await hash(salt, pin) }));
}

export async function verifyPin(pin: string): Promise<boolean> {
  const v = read();
  return !!v && (await hash(v.salt, pin)) === v.hash;
}

export function clearPin(): void {
  localStorage.removeItem(KEY);
}
