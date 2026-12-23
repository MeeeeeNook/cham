import 'server-only';
import { sql } from 'drizzle-orm';
import { db, rateLimits } from '@/db';
import { L } from './fmt';
import { Oops } from './util';

/** Đếm theo khóa trong một khoảng thời gian. Trả về false khi vượt ngưỡng. */
export async function hit(key: string, max: number, seconds: number) {
  const r = await db.execute<{ count: number }>(sql`
    insert into ${rateLimits} as r (key, count, reset_at) values (${key}, 1, now() + make_interval(secs => ${seconds}))
    on conflict (key) do update set
      count = case when r.reset_at < now() then 1 else r.count + 1 end,
      reset_at = case when r.reset_at < now() then now() + make_interval(secs => ${seconds}) else r.reset_at end
    returning count`);
  return Number(r.rows[0].count) <= max;
}
export async function guard(key: string, max: number, seconds: number, msg = L('Bạn thao tác quá nhanh. Đợi ít phút rồi thử lại.', 'Too many attempts. Please wait a few minutes and try again.')) {
  if (!(await hit(key, max, seconds))) throw new Oops(msg);
}
export async function clearLimit(key: string) {
  await db.execute(sql`delete from ${rateLimits} where key = ${key}`);
}
