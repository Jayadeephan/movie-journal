import { resetDb } from '../test/resetDb';
import { getBlob, putBlob } from './blobs';

beforeEach(resetDb);

test('putBlob/getBlob round-trips bytes and type', async () => {
  const id = await putBlob(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }));
  const b = await getBlob(id);
  expect(b?.type).toBe('image/jpeg');
  expect(new Uint8Array(await b!.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
});

test('unknown id → undefined', async () => {
  expect(await getBlob('nope')).toBeUndefined();
});
