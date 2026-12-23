import 'server-only';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { collectionItems, collections, db, products, users } from '@/db';
import { isCollectionShareToken } from './collections';
import { shown } from './shop';

export const ownedCollections = (user: string) => db.select({
  id: collections.id, name: collections.name, shared: sql<boolean>`${collections.shareToken} is not null`,
  n: sql<number>`(select count(*)::integer from ${collectionItems} where ${collectionItems.collectionId} = ${collections.id})`,
}).from(collections).where(eq(collections.userId, user)).orderBy(desc(collections.updatedAt)).limit(40);

export const ownedCollection = (id: string, user: string) => db.query.collections.findFirst({ where: and(eq(collections.id, id), eq(collections.userId, user)) });
const publicProductFields = { id: true, slug: true, name: true, nameEn: true, craft: true } as const;
export async function collectionPieces(ids: string[]) {
  if (!ids.length) return [];
  const rows = await db.query.products.findMany({ where: and(inArray(products.id, ids), shown()), columns: publicProductFields, with: { images: { columns: { imageId: true }, orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: { columns: { name: true, demo: true } } } });
  const map = new Map(rows.map(p => [p.id, p]));
  return ids.flatMap(id => map.get(id) ? [map.get(id)!] : []);
}
export const collectionItemIds = async (id: string) => (await db.select({ id: collectionItems.productId }).from(collectionItems)
  .where(eq(collectionItems.collectionId, id)).orderBy(desc(collectionItems.createdAt), desc(collectionItems.productId)).limit(100)).map(r => r.id);

/** No owner details or user ID selected for a public link. */
export async function sharedCollection(token: string) {
  if (!isCollectionShareToken(token)) return null;
  const [row] = await db.select({ id: collections.id, name: collections.name }).from(collections)
    .innerJoin(users, eq(users.id, collections.userId)).where(and(eq(collections.shareToken, token), eq(users.locked, false), eq(users.guest, false))).limit(1);
  if (!row) return null;
  const items = await collectionPieces(await collectionItemIds(row.id));
  return { name: row.name, items };
}
