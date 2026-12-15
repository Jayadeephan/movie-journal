import { db, openDb } from './db';

test('openDb succeeds normally', async () => {
  expect(await openDb()).toEqual({ ok: true });
});

test('openDb reports failure instead of throwing', async () => {
  db.close();
  vi.spyOn(db, 'open').mockRejectedValueOnce(new Error('blocked'));
  expect(await openDb()).toEqual({ ok: false, reason: expect.any(String) });
});
