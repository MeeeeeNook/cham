/** Run only against a disposable local database named cham_translation_test. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, dbUrl, users, workshops, products, inquiries, posts, comments } from '../src/db';
import { readPublicTranslation as read } from '../src/lib/public-translation-db';
async function main() {
  const u = new URL(dbUrl() || 'https://invalid.invalid');
  assert.ok(['127.0.0.1', 'localhost'].includes(u.hostname) && u.pathname === '/cham_translation_test', 'disposable local DB required');
  const [owner] = await db.insert(users).values({ name: 'Fixture', passwordHash: 'test', email: 'fixture@example.invalid' }).returning();
  const [shop, other] = await db.insert(workshops).values(['one', 'two'].map(slug => ({ slug, name: slug, ownerId: owner.id, craft: 'gom', address: '', province: '', phone: '', status: 'approved' as const }))).returning();
  const [product, wrong, inactive] = await db.insert(products).values([
    { workshopId: shop.id, name: 'One', craft: 'gom', status: 'active' },
    { workshopId: other.id, name: 'Two', craft: 'gom', status: 'active' },
    { workshopId: shop.id, name: 'Hidden', craft: 'gom', status: 'draft' },
  ]).returning();
  const [post, pending] = await db.insert(posts).values([
    { slug: 'public-test', kind: 'guide', title: 'Public', status: 'published', workshopId: shop.id },
    { slug: 'private-test', kind: 'guide', title: 'Private', status: 'pending' },
  ]).returning();
  const [c, hidden, unpub] = await db.insert(comments).values([
    { postId: post.id, userId: owner.id, body: 'Bài công khai' },
    { postId: post.id, userId: owner.id, body: 'Hidden', hidden: true },
    { postId: pending.id, userId: owner.id, body: 'Unpublished' },
  ]).returning();
  const make = (productId: string | null) => ({ workshopId: shop.id, productId, kind: 'question' as const, name: 'Private Name', contact: 'secret@example.invalid', shown: true, status: 'answered' as const, message: 'Bát nào?', reply: 'Bát gốm' });
  const [q, mismatch, notActive, concealed, unanswered, visit, general] = await db.insert(inquiries).values([
    make(product.id), make(wrong.id), make(inactive.id), { ...make(product.id), shown: false },
    { ...make(product.id), status: 'new' }, { ...make(product.id), kind: 'visit' }, make(null)
  ]).returning();
  const cr = (id: string, parentId = post.id) => read({ kind: 'comment', id, parentId });
  const qr = (id: string, parentId = shop.id, productId?: string) => read({ kind: 'inquiry', id, parentId, productId });
  assert.deepEqual(await cr(c.id), { body: 'Bài công khai' });
  for (const [id, parent] of [[hidden.id, post.id], [unpub.id, pending.id], [c.id, pending.id], [randomUUID(), post.id]]) assert.equal(await cr(id, parent), null);
  assert.deepEqual(await qr(q.id, shop.id, product.id), { question: 'Bát nào?', answer: 'Bát gốm' });
  assert.deepEqual(await qr(general.id), { question: 'Bát nào?', answer: 'Bát gốm' });
  for (const bad of [mismatch, notActive, concealed, unanswered, visit]) assert.equal(await qr(bad.id), null);
  assert.equal(await qr(q.id, other.id), null); assert.equal(await qr(q.id, shop.id, wrong.id), null); assert.equal(await qr(general.id, shop.id, product.id), null);
  await db.update(workshops).set({ status: 'suspended' }).where(eq(workshops.id, shop.id));
  assert.equal(await cr(c.id), null); assert.equal(await qr(q.id), null);
  if (process.env.TRANSLATION_BROWSER_FIXTURE === '1') await db.update(workshops).set({ status: 'approved' }).where(eq(workshops.id, shop.id));
  console.log('Public translation DB visibility: 16 assertions passed');
}
main().then(() => process.exit(0), e => { console.error(e); process.exit(1); });
