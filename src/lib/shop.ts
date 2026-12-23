import { slugify } from './util';
import 'server-only';
import { and, count, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { db, posts, products, workshops } from '@/db';
import { live } from './query';
/** Truy vấn dùng chung cho các trang công khai. */
export const shown = () => and(eq(products.status, 'active'), inArray(products.workshopId, live()));
export const countBy = async () => new Map((await db.select({ w: products.workshopId, n: count() }).from(products).where(eq(products.status, 'active')).groupBy(products.workshopId)).map((r) => [r.w, r.n]));
export const byCraft = () => db.select({ k: products.craft, n: count(), img: sql<string | null>`(array_agg((select image_id from cham.product_images i where i.product_id = "cham"."products"."id" order by position limit 1) order by ${products.createdAt}))[1]` }).from(products).where(shown()).groupBy(products.craft).orderBy(desc(count()));
export const postWith = { workshop: { columns: { name: true, demo: true } }, author: { columns: { name: true, role: true, demo: true, guest: true, locked: true } } } as const;
/** Bài đang hiện: đã đăng, và nếu là bài của xưởng thì xưởng không bị khóa. */
export const published = and(eq(posts.status, 'published'), or(isNull(posts.workshopId), inArray(posts.workshopId, live())))!;
export const shopsQuery = (limit = 60) => db.query.workshops.findMany({ where: eq(workshops.status, 'approved'), orderBy: [desc(sql`${workshops.coverId} is not null`), workshops.createdAt], limit, with: { village: true } });
export const villageOptions = async () => Object.fromEntries((await db.query.villages.findMany({ columns: { id: true, name: true, province: true }, orderBy: (v, { asc }) => asc(v.name) })).map((v) => [v.id, `${v.name}, ${v.province}`]));
/** Đường dẫn trang nghệ nhân: tên không dấu, kèm tám ký tự đầu của mã để không trùng. */
export const makerHref = (a: { id: string; name: string }) => `/nghe-nhan/${slugify(a.name)}-${a.id.slice(0, 8)}`;
export const makerKey = (slug: string) => slug.match(/([0-9a-f]{8})$/)?.[1] ?? '';
