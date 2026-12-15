import { useEffect, useState } from 'react';
import { newId } from '../lib/id';
import { db, now } from './db';

export async function putBlob(data: Blob): Promise<string> {
  const id = newId();
  await db.blobs.add({ id, type: data.type, bytes: await data.arrayBuffer(), createdAt: now() });
  return id;
}

export async function getBlob(id: string): Promise<Blob | undefined> {
  const row = await db.blobs.get(id);
  return row ? new Blob([row.bytes], { type: row.type }) : undefined;
}

export function useBlobUrl(id?: string): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!id) {
      setUrl(undefined);
      return;
    }
    let live = true;
    let made: string | undefined;
    getBlob(id).then((b) => {
      if (!live || !b) return;
      made = URL.createObjectURL(b);
      setUrl(made);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [id]);
  return url;
}
