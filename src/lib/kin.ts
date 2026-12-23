import 'server-only';
import { and, eq, inArray } from 'drizzle-orm';
import { db, products } from '@/db';
import { live } from './query';
import { rankKin } from './kin-rank';

export async function kinOf(id: string, take = 4, skip?: string) {
  const all = await db.query.products.findMany({ where: and(eq(products.status, 'active'), inArray(products.workshopId, live())), limit: 600, with: { workshop: true, images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } });
  const me = all.find((p) => p.id === id) ?? (await db.query.products.findFirst({ where: eq(products.id, id), with: { workshop: true, images: true } }));
  if (!me) return [];
  return rankKin(me, all, take, skip);
}
