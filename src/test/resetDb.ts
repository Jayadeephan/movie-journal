import { db } from '../db/db';

export async function resetDb() {
  db.close();
  await db.delete();
  await db.open();
}
