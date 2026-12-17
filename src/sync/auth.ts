/** Google sign-in for Drive sync, done entirely in the browser (no server of ours). */

const KEY = 'mj-sync';
export const SCOPE = 'https://www.googleapis.com/auth/drive.appdata email';
const GIS = 'https://accounts.google.com/gsi/client';

export interface Session {
  email: string;
  token?: string;
  /** Milliseconds since 1970, when Google says the token stops working. */
  expiresAt?: number;
  lastSync?: string;
}

/** Public OAuth client id, set at build time. Empty means sync isn't set up on this copy of the app. */
export function clientId(): string {
  return ((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '').trim();
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    const s = raw ? (JSON.parse(raw) as Session) : null;
    return s && typeof s.email === 'string' ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: sync simply asks again next time */
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

/** True while the token has more than a minute left. */
export function tokenValid(s: Session | null): boolean {
  return !!s?.token && !!s.expiresAt && s.expiresAt - 60_000 > Date.now();
}

interface TokenResponse { access_token?: string; expires_in?: number | string; error?: string }
interface TokenClient { requestAccessToken(o?: { prompt?: string; login_hint?: string }): void }
interface Gis {
  accounts: {
    oauth2: {
      initTokenClient(c: {
        client_id: string;
        scope: string;
        callback: (r: TokenResponse) => void;
        error_callback?: (e: { type?: string }) => void;
      }): TokenClient;
    };
  };
}

let loading: Promise<Gis> | null = null;
function loadGis(): Promise<Gis> {
  const w = window as unknown as { google?: Gis };
  if (w.google?.accounts?.oauth2) return Promise.resolve(w.google);
  loading ??= new Promise<Gis>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = GIS;
    s.async = true;
    s.onload = () => (w.google?.accounts?.oauth2 ? resolve(w.google) : reject(new Error("Couldn't reach Google")));
    s.onerror = () => {
      loading = null;
      reject(new Error("Couldn't reach Google"));
    };
    document.head.append(s);
  });
  return loading;
}

/**
 * Opens Google's sign-in popup. Call it only from a tap: browsers block popups otherwise.
 * With `hint` (the account already used) Google skips the consent screen.
 */
export async function requestToken(hint?: string): Promise<{ token: string; expiresAt: number; email: string }> {
  const gis = await loadGis();
  const r = await new Promise<TokenResponse>((resolve, reject) => {
    const client = gis.accounts.oauth2.initTokenClient({
      client_id: clientId(),
      scope: SCOPE,
      callback: resolve,
      error_callback: (e) => reject(new Error(e.type === 'popup_closed' ? 'Sign-in was closed' : "Couldn't sign in with Google")),
    });
    client.requestAccessToken(hint ? { prompt: '', login_hint: hint } : { prompt: 'consent' });
  });
  if (!r.access_token) throw new Error("Couldn't sign in with Google");
  const expiresAt = Date.now() + Number(r.expires_in ?? 3600) * 1000;
  const me = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${r.access_token}` } });
  const email = me.ok ? ((await me.json()) as { email?: string }).email ?? '' : '';
  return { token: r.access_token, expiresAt, email: email || hint || '' };
}
