/** The few Drive calls sync needs, all inside the hidden app folder. */

export class AuthLapsed extends Error {
  constructor() {
    super('Google sign-in has lapsed');
    this.name = 'AuthLapsed';
  }
}

export interface DriveFile { id: string; name: string; mimeType: string }

export interface Drive {
  list(): Promise<DriveFile[]>;
  read(id: string): Promise<Blob>;
  create(name: string, data: Blob): Promise<string>;
  update(id: string, data: Blob): Promise<void>;
  remove(id: string): Promise<void>;
}

const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export function driveApi(token: string, fetcher: Fetcher = (u, i) => fetch(u, i)): Drive {
  const call = async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    const res = await fetcher(url, { ...init, headers });
    if (res.status === 401) throw new AuthLapsed();
    if (!res.ok) throw new Error(`Drive said ${res.status}`);
    return res;
  };

  return {
    async list() {
      const out: DriveFile[] = [];
      let page: string | undefined;
      do {
        const q = new URLSearchParams({ spaces: 'appDataFolder', fields: 'nextPageToken,files(id,name,mimeType)', pageSize: '1000' });
        if (page) q.set('pageToken', page);
        const body = (await (await call(`${API}?${q}`)).json()) as { files?: DriveFile[]; nextPageToken?: string };
        out.push(...(body.files ?? []));
        page = body.nextPageToken;
      } while (page);
      return out;
    },
    async read(id) {
      return (await call(`${API}/${encodeURIComponent(id)}?alt=media`)).blob();
    },
    async create(name, data) {
      const boundary = `mj-${Math.random().toString(36).slice(2)}`;
      const meta = JSON.stringify({ name, parents: ['appDataFolder'], mimeType: data.type || 'application/octet-stream' });
      const body = new Blob([
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`,
        `--${boundary}\r\nContent-Type: ${data.type || 'application/octet-stream'}\r\n\r\n`,
        data,
        `\r\n--${boundary}--`,
      ]);
      const res = await call(`${UPLOAD}?uploadType=multipart&fields=id`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      });
      return ((await res.json()) as { id: string }).id;
    },
    async update(id, data) {
      await call(`${UPLOAD}/${encodeURIComponent(id)}?uploadType=media`, {
        method: 'PATCH',
        headers: { 'Content-Type': data.type || 'application/octet-stream' },
        body: data,
      });
    },
    async remove(id) {
      await call(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  };
}
