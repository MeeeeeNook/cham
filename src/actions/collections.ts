'use server';
import { and, count, eq, ne, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { collections, collectionItems, db, favorites, products, users, workshops, type Tx } from '@/db';
import { act } from '@/lib/act';
import { actUser } from '@/lib/auth';
import { collectionName, collectionPath, MAX_COLLECTIONS, MAX_COLLECTION_ITEMS } from '@/lib/collections';
import { L } from '@/lib/fmt';
import { mustId, Oops, token } from '@/lib/util';

const unavailable = () => new Oops(L('Không tìm thấy bộ sưu tập của bạn.', 'We could not find your collection.'));
const nameFrom = (fd: FormData) => {
  const name = collectionName(fd.get('name'));
  if (!name) throw new Oops(L('Nhập tên bộ sưu tập từ 1 đến 80 ký tự.', 'Enter a collection name of 1–80 characters.'));
  return name;
};
// Every mutation is owner scoped. Lock the collection during changes to serialize caps and share state.
async function owned(tx: Tx, userId: string, id: string) {
  const [row] = await tx.select().from(collections).where(and(eq(collections.id, id), eq(collections.userId, userId))).for('update');
  if (!row) throw unavailable();
  return row;
}
async function uniqueName(tx: Tx, userId: string, name: string, except?: string) {
  const [match] = await tx.select({ id: collections.id }).from(collections).where(and(eq(collections.userId, userId),
    sql`lower(${collections.name}) = lower(${name})`, except ? ne(collections.id, except) : undefined)).limit(1);
  if (match) throw new Oops(L('Bạn đã có bộ sưu tập tên này.', 'You already have a collection with that name.'));
}
export const createCollection = act(async fd => {
  const u = await actUser(), name = nameFrom(fd);
  const id = await db.transaction(async tx => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, u.id)).for('update');
    await uniqueName(tx, u.id, name);
    const [n] = await tx.select({ n: count() }).from(collections).where(eq(collections.userId, u.id));
    if (n.n >= MAX_COLLECTIONS) throw new Oops(L('Bạn đã có tối đa 40 bộ sưu tập.', 'You have reached the limit of 40 collections.'));
    const [row] = await tx.insert(collections).values({ userId: u.id, name }).returning({ id: collections.id });
    return row.id;
  });
  redirect(collectionPath(id));
});
export const renameCollection = act(async fd => {
  const u = await actUser(), id = mustId(fd), name = nameFrom(fd);
  await db.transaction(async tx => {
    // Same lock order as create; prevents concurrent duplicate names for one owner.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, u.id)).for('update');
    await owned(tx, u.id, id);
    await uniqueName(tx, u.id, name, id);
    await tx.update(collections).set({ name, updatedAt: new Date() }).where(and(eq(collections.id, id), eq(collections.userId, u.id)));
  });
  return { ok: L('Đã đổi tên.', 'Name updated.') };
});
export const addCollectionItem = act(async fd => {
  const u = await actUser(), id = mustId(fd), productId = mustId(fd, 'product');
  await db.transaction(async tx => {
    await owned(tx, u.id, id);
    const [saved] = await tx.select({ id: products.id }).from(favorites).innerJoin(products, eq(products.id, favorites.productId))
      .innerJoin(workshops, eq(workshops.id, products.workshopId)).where(and(eq(favorites.userId, u.id), eq(favorites.productId, productId), eq(products.status, 'active'), eq(workshops.status, 'approved'))).limit(1);
    if (!saved) throw new Oops(L('Bạn cần lưu món đang hiển thị trước khi thêm vào bộ sưu tập.', 'Save an available piece before adding it to a collection.'));
    const [exists] = await tx.select({ id: collectionItems.productId }).from(collectionItems).where(and(eq(collectionItems.collectionId, id), eq(collectionItems.productId, productId)));
    if (exists) return;
    const [n] = await tx.select({ n: count() }).from(collectionItems).where(eq(collectionItems.collectionId, id));
    if (n.n >= MAX_COLLECTION_ITEMS) throw new Oops(L('Một bộ sưu tập chỉ chứa tối đa 100 món.', 'A collection can contain up to 100 pieces.'));
    await tx.insert(collectionItems).values({ collectionId: id, productId }).onConflictDoNothing();
    await tx.update(collections).set({ updatedAt: new Date() }).where(and(eq(collections.id, id), eq(collections.userId, u.id)));
  });
  return { ok: L('Món đã có trong bộ sưu tập.', 'Piece is in the collection.') };
});
export const removeCollectionItem = act(async fd => {
  const u = await actUser(), id = mustId(fd), productId = mustId(fd, 'product');
  await db.transaction(async tx => {
    await owned(tx, u.id, id);
    await tx.delete(collectionItems).where(and(eq(collectionItems.collectionId, id), eq(collectionItems.productId, productId)));
    await tx.update(collections).set({ updatedAt: new Date() }).where(and(eq(collections.id, id), eq(collections.userId, u.id)));
  });
  return { ok: L('Đã bỏ món khỏi bộ sưu tập.', 'Removed from the collection.') };
});
export const enableCollectionShare = act(async fd => {
  const u = await actUser(), id = mustId(fd);
  // Explicit checkbox: do not make any list public by a generic save or direct URL.
  if (fd.get('consent') !== 'on') throw new Oops(L('Xác nhận bất kỳ ai có đường dẫn đều xem được bộ sưu tập.', 'Confirm that anyone with the link can view this collection.'));
  await db.transaction(async tx => {
    const row = await owned(tx, u.id, id);
    if (row.shareToken) return;
    await tx.update(collections).set({ shareToken: token(), updatedAt: new Date() }).where(and(eq(collections.id, id), eq(collections.userId, u.id)));
  });
  return { ok: L('Đã bật đường dẫn chia sẻ.', 'Sharing link created.') };
});
export const revokeCollectionShare = act(async fd => {
  const u = await actUser(), id = mustId(fd);
  await db.transaction(async tx => {
    await owned(tx, u.id, id);
    await tx.update(collections).set({ shareToken: null, updatedAt: new Date() }).where(and(eq(collections.id, id), eq(collections.userId, u.id)));
  });
  return { ok: L('Đường dẫn cũ không còn xem được.', 'The old link no longer works.') };
});
export const deleteCollection = act(async fd => {
  if (fd.get('confirm') !== 'on') throw new Oops(L('Xác nhận xóa bộ sưu tập này.', 'Confirm that you want to delete this collection.'));
  const u = await actUser(), id = mustId(fd);
  const [gone] = await db.delete(collections).where(and(eq(collections.id, id), eq(collections.userId, u.id))).returning({ id: collections.id });
  if (!gone) throw unavailable();
  redirect('/yeu-thich');
});
