import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema';
import { ownUrl, sharedUrl } from './url.mjs';

export const dbUrl = () => ownUrl() || sharedUrl();
export type DB = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<DB['transaction']>[0]>[0];
const store = globalThis as unknown as { __chamDb?: DB };

function connect(): DB {
  const url = dbUrl();
  if (!url) throw new Error('Thiếu DATABASE_URL');
  const pool = new pg.Pool({ connectionString: url.replace(/sslmode=(require|prefer|verify-ca)/, 'sslmode=verify-full'), max: 5, idleTimeoutMillis: 10_000 });
  pool.on('error', (e) => console.error('pg pool', e.message));
  return drizzle(pool, { schema });
}
// Nối khi dùng lần đầu, nên build được cả khi chưa có cơ sở dữ liệu.
export const db = new Proxy({} as DB, {
  get(_, key) {
    store.__chamDb ??= connect();
    const v = Reflect.get(store.__chamDb, key);
    return typeof v === 'function' ? v.bind(store.__chamDb) : v;
  },
});
export * from './schema';
