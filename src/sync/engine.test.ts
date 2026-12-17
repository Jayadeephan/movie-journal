import { resetDb } from '../test/resetDb';
import { movie } from '../test/fixtures';
import { db } from '../db/db';
import { putBlob } from '../db/blobs';
import { AuthLapsed, driveApi, type Drive } from './drive';
import { deleteRemote, syncOnce } from './engine';

class FakeDrive implements Drive {
  files = new Map<string, { name: string; mimeType: string; data: Blob }>();
  updates = 0;
  creates = 0;
  private n = 0;
  async list() {
    return [...this.files].map(([id, f]) => ({ id, name: f.name, mimeType: f.mimeType }));
  }
  async read(id: string) {
    return this.files.get(id)!.data;
  }
  async create(name: string, data: Blob) {
    const id = `f${++this.n}`;
    this.files.set(id, { name, mimeType: data.type, data });
    this.creates++;
    return id;
  }
  async update(id: string, data: Blob) {
    this.files.get(id)!.data = data;
    this.updates++;
  }
  async remove(id: string) {
    this.files.delete(id);
  }
  journalId() {
    return [...this.files].find(([, f]) => f.name === 'journal.json')![0];
  }
  async journalJson() {
    return JSON.parse(await this.files.get(this.journalId())!.data.text());
  }
}

beforeEach(resetDb);

test('the first sync uploads the journal and every photo', async () => {
  await db.movies.add(movie({ watchedOn: '2026-01-01', title: 'Salt Road' }));
  const blobId = await putBlob(new Blob(['pic'], { type: 'image/jpeg' }));
  const d = new FakeDrive();
  const r = await syncOnce(d);
  expect(r).toMatchObject({ pushed: true, blobsUp: 1, blobsDown: 0 });
  const j = await d.journalJson();
  expect(j).toMatchObject({ app: 'movie-journal', version: 3, blobs: [] });
  expect(j.movies.map((m: { title: string }) => m.title)).toEqual(['Salt Road']);
  expect([...d.files.values()].find((f) => f.name === `blob-${blobId}`)?.mimeType).toBe('image/jpeg');
});

test('newer edits from Drive come in and newer edits here stay', async () => {
  const here = movie({ watchedOn: '2026-01-01', title: 'Newer here', updatedAt: '2026-06-01T00:00:00.000Z' });
  const there = movie({ watchedOn: '2026-01-02', title: 'Old here', updatedAt: '2026-01-01T00:00:00.000Z' });
  await db.movies.bulkAdd([here, there]);
  const d = new FakeDrive();
  await syncOnce(d);
  const j = await d.journalJson();
  j.movies = [
    { ...here, title: 'Stale there', updatedAt: '2026-02-01T00:00:00.000Z' },
    { ...there, title: 'Newer there', updatedAt: '2026-03-01T00:00:00.000Z' },
  ];
  await d.update(d.journalId(), new Blob([JSON.stringify(j)], { type: 'application/json' }));
  const r = await syncOnce(d);
  expect(r.pulled).toBe(1);
  expect((await db.movies.get(here.id))!.title).toBe('Newer here');
  expect((await db.movies.get(there.id))!.title).toBe('Newer there');
  expect(r.pushed).toBe(true);
  expect((await d.journalJson()).movies.find((m: { id: string }) => m.id === here.id).title).toBe('Newer here');
});

test('a second sync with nothing new uploads nothing', async () => {
  await db.movies.add(movie({ watchedOn: '2026-01-01' }));
  await putBlob(new Blob(['pic'], { type: 'image/png' }));
  const d = new FakeDrive();
  await syncOnce(d);
  const before = { u: d.updates, c: d.creates };
  const r = await syncOnce(d);
  expect(r).toEqual({ pulled: 0, pushed: false, blobsUp: 0, blobsDown: 0 });
  expect({ u: d.updates, c: d.creates }).toEqual(before);
});

test('photos on Drive but not here are downloaded', async () => {
  const d = new FakeDrive();
  await d.create('blob-abc', new Blob(['xyz'], { type: 'image/webp' }));
  const r = await syncOnce(d);
  expect(r.blobsDown).toBe(1);
  const b = await db.blobs.get('abc');
  expect(b).toMatchObject({ id: 'abc', type: 'image/webp' });
  expect(b!.bytes.byteLength).toBe(3);
});

test('a damaged Drive copy changes nothing here', async () => {
  const m = movie({ watchedOn: '2026-01-01' });
  await db.movies.add(m);
  const d = new FakeDrive();
  await d.create('journal.json', new Blob(['{"app":"movie-journal","version":3,"movies":[{"id":1}],"diary":[],"blobs":[]}']));
  await expect(syncOnce(d)).rejects.toThrow('This backup file is damaged.');
  expect(await db.movies.toArray()).toEqual([m]);
  expect(d.updates).toBe(0);
});

test('a Drive copy from a newer app version changes nothing here', async () => {
  const d = new FakeDrive();
  await d.create('journal.json', new Blob([JSON.stringify({ app: 'movie-journal', version: 99, movies: [], diary: [], blobs: [] })]));
  await expect(syncOnce(d)).rejects.toThrow(/newer version/);
  expect(d.updates).toBe(0);
});

test('changes another device overwrote are uploaded again', async () => {
  const mine = movie({ watchedOn: '2026-01-01', title: 'Only here' });
  await db.movies.add(mine);
  const d = new FakeDrive();
  await syncOnce(d);
  const j = await d.journalJson();
  j.movies = [];
  await d.update(d.journalId(), new Blob([JSON.stringify(j)]));
  const r = await syncOnce(d);
  expect(r.pushed).toBe(true);
  expect((await d.journalJson()).movies.map((m: { id: string }) => m.id)).toEqual([mine.id]);
});

test('deleteRemote removes every file', async () => {
  const d = new FakeDrive();
  await d.create('journal.json', new Blob(['{}']));
  await d.create('blob-1', new Blob(['x']));
  await deleteRemote(d);
  expect(d.files.size).toBe(0);
});

test('reports picture progress as it uploads and downloads', async () => {
  await putBlob(new Blob(['a'], { type: 'image/jpeg' }));
  await putBlob(new Blob(['b'], { type: 'image/jpeg' }));
  const d = new FakeDrive();
  await d.create('blob-remote1', new Blob(['r'], { type: 'image/png' }));
  const seen: string[] = [];
  await syncOnce(d, (p) => seen.push(`${p.dir} ${p.done}/${p.total}`));
  expect(seen).toEqual(['up 0/2', 'up 1/2', 'up 2/2', 'down 0/1', 'down 1/1']);
});

describe('driveApi', () => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  test('a 401 means the sign-in lapsed', async () => {
    const api = driveApi('t', async () => json({}, 401));
    await expect(api.list()).rejects.toBeInstanceOf(AuthLapsed);
  });

  test('list follows every page and sends the token', async () => {
    const seen: string[] = [];
    const api = driveApi('tok', async (url, init) => {
      seen.push(String(url));
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok');
      return String(url).includes('pageToken=p2')
        ? json({ files: [{ id: '2', name: 'b', mimeType: 'x' }] })
        : json({ files: [{ id: '1', name: 'a', mimeType: 'x' }], nextPageToken: 'p2' });
    });
    expect((await api.list()).map((f) => f.id)).toEqual(['1', '2']);
    expect(seen[0]).toContain('spaces=appDataFolder');
  });

  test('a request that never answers gives up after the time limit', async () => {
    const api = driveApi('t', (_url, init) => new Promise((_res, rej) => {
      init?.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')));
    }), 30);
    await expect(api.list()).rejects.toThrow('Google Drive took too long to answer.');
  });

  test('other errors say what Drive answered', async () => {
    const api = driveApi('t', async () => json({}, 500));
    await expect(api.read('x')).rejects.toThrow('Drive said 500');
  });
});
