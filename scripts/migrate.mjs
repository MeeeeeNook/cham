// Chạy các tệp SQL trong ./drizzle. Bỏ qua khi chưa có cơ sở dữ liệu để bản build vẫn lên được.
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { existsSync, readFileSync } from 'node:fs';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  const line = readFileSync('.env.local', 'utf8').split('\n').find((l) => l.startsWith('DATABASE_URL='));
  if (line) process.env.DATABASE_URL = line.slice('DATABASE_URL='.length).trim();
}
// Migration cần kết nối trực tiếp, không qua pooler.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.log('[migrate] Chưa có DATABASE_URL, bỏ qua.');
  process.exit(0);
}
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query('select pg_advisory_lock(727001)');
await migrate(drizzle(client), { migrationsFolder: './drizzle', migrationsSchema: 'cham' });
await client.query('select pg_advisory_unlock(727001)');
await client.end();
console.log('[migrate] Cơ sở dữ liệu đã cập nhật.');
