// Cập nhật bảng bằng các tệp SQL trong ./drizzle. Bỏ qua khi chưa có cơ sở dữ liệu để bản build vẫn lên được.
// Nếu vừa thêm kho riêng (CHAM_DATABASE_URL) còn trống, chép dữ liệu CHẠM từ kho cũ (DATABASE_URL) sang.
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { existsSync, readFileSync } from 'node:fs';
import { ownUrl, sharedUrl } from '../src/db/url.mjs';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  const line = readFileSync('.env.local', 'utf8').split('\n').find((l) => l.startsWith('DATABASE_URL='));
  if (line) process.env.DATABASE_URL = line.slice('DATABASE_URL='.length).trim();
}
const shared = sharedUrl(process.env, true), own = ownUrl(process.env, true);
const url = own || shared;
if (!url) { console.log('[migrate] Chưa có cơ sở dữ liệu, bỏ qua.'); process.exit(0); }

const db = new pg.Client({ connectionString: url.replace(/sslmode=(require|prefer|verify-ca)/, 'sslmode=verify-full') });
await db.connect();
await db.query('select pg_advisory_lock(727001)');
await migrate(drizzle(db), { migrationsFolder: './drizzle', migrationsSchema: 'cham' });
if (own && shared && own !== shared) await copyFrom(shared);
await db.query('select pg_advisory_unlock(727001)');
await db.end();
console.log('[migrate] Cơ sở dữ liệu đã cập nhật.');

async function copyFrom(oldUrl) {
  if ((await db.query('select 1 from cham.users limit 1')).rowCount) return;
  const old = new pg.Client({ connectionString: oldUrl });
  await old.connect();
  try {
    if (!(await old.query("select to_regclass('cham.users') as t")).rows[0].t) return;
    const T = ['settings', 'users', 'sessions', 'password_resets', 'notifications', 'images', 'recognitions', 'villages', 'village_managers', 'workshops', 'workshop_members', 'invites', 'artisans', 'products', 'product_images', 'batches', 'passports', 'passport_events', 'scans', 'nfc_tags', 'transfers', 'reports', 'favorites', 'collections', 'collection_items', 'cart_items', 'orders', 'order_items', 'reviews', 'subscriptions', 'payments', 'claim_requests', 'audits', 'posts', 'comments', 'reactions', 'follows', 'inquiries', 'guest_reply_mail'];
    const have = (await old.query("select table_name as t from information_schema.tables where table_schema = 'cham'")).rows.map((r) => r.t);
    // Transient article read-window digests, rate limits and regenerable image thumbnails are not copied.
    const miss = have.filter((t) => !T.includes(t) && !['__drizzle_migrations', 'rate_limits', 'article_read_windows', 'image_thumbnails'].includes(t));
    if (miss.length) throw new Error(`Chưa biết chép bảng: ${miss.join(', ')}`);
    await old.query('begin isolation level repeatable read read only');
    await db.query('begin');
    for (const t of T.filter((x) => have.includes(x))) {
      const cols = (await old.query("select string_agg(quote_ident(column_name), ',') as c from information_schema.columns where table_schema = 'cham' and table_name = $1", [t])).rows[0].c;
      let n = 0;
      for (const step = t === 'images' ? 10 : 500; ; n += step) {
        const j = (await old.query(`select json_agg(x)::text as j from (select * from cham.${t} order by ctid limit ${step} offset ${n}) x`)).rows[0].j;
        if (!j) break;
        await db.query(`insert into cham.${t} (${cols}) overriding system value select ${cols} from json_populate_recordset(null::cham.${t}, $1::json)`, [j]);
      }
    }
    for (const t of ['passport_events', 'scans']) await db.query(`select setval(pg_get_serial_sequence('cham.${t}', 'id'), greatest((select coalesce(max(id), 0) from cham.${t}), 1))`);
    await db.query('commit');
    console.log('[migrate] Đã chép dữ liệu sang kho riêng. Kho cũ giữ nguyên.');
  } catch (err) { await db.query('rollback').catch(() => {}); throw err; } finally { await old.end(); }
}
