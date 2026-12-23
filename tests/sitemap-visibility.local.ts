// Integration regression using a disposable local database only.
// Create database cham_sitemap_qa, migrate, then set DATABASE_URL to it and run:
// SITE_URL=http://localhost:3000 node --require ./scripts/no-server-only.cjs --import tsx tests/sitemap-visibility.local.ts
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { db, dbUrl, posts, users, workshops } from '../src/db';
import sitemap from '../src/app/sitemap';
const selectedUrl = dbUrl();
assert(selectedUrl, 'Explicit disposable local connection required');
const url = new URL(selectedUrl);
assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.pathname === '/cham_sitemap_qa', 'Disposable local DB only');
process.env.SITE_URL = 'http://localhost:3000';

async function main() {
  const [u] = await db.insert(users).values({ name: 'QA sitemap fixture', email: 'sitemap-qa@cham.test', passwordHash: 'fixture-not-for-login' }).returning();
  const [active, suspended] = await db.insert(workshops).values([
    { slug: 'qa-sitemap-active-shop', name: 'QA active', ownerId: u.id, craft: 'gom', address: '', province: 'Hà Nội', phone: '', status: 'approved' },
    { slug: 'qa-sitemap-suspended-shop', name: 'QA suspended', ownerId: u.id, craft: 'gom', address: '', province: 'Hà Nội', phone: '', status: 'suspended' },
  ]).returning();
  await db.insert(posts).values([
    { slug: 'qa-sitemap-editorial', kind: 'guide', title: 'Editorial', authorId: u.id, status: 'published' },
    { slug: 'qa-sitemap-live', kind: 'guide', title: 'Live shop article', workshopId: active.id, status: 'published' },
    { slug: 'qa-sitemap-blocked', kind: 'guide', title: 'Suspended shop article', workshopId: suspended.id, status: 'published' },
    { slug: 'qa-sitemap-draft', kind: 'guide', title: 'Draft', workshopId: active.id, status: 'draft' },
    { slug: 'qa-sitemap-hidden', kind: 'guide', title: 'Hidden article', authorId: u.id, status: 'hidden' },
  ]);
  const articleSlugs = (map: Awaited<ReturnType<typeof sitemap>>) => map.map(x => new URL(x.url).pathname).filter(p => p.startsWith('/bai/qa-sitemap-')).sort();
  assert.deepEqual(articleSlugs(await sitemap()), ['/bai/qa-sitemap-editorial', '/bai/qa-sitemap-live']);
  await db.update(workshops).set({ status: 'approved' }).where(eq(workshops.id, suspended.id));
  assert.deepEqual(articleSlugs(await sitemap()), ['/bai/qa-sitemap-blocked', '/bai/qa-sitemap-editorial', '/bai/qa-sitemap-live']);
  await db.update(workshops).set({ status: 'suspended' }).where(eq(workshops.id, active.id));
  assert.deepEqual(articleSlugs(await sitemap()), ['/bai/qa-sitemap-blocked', '/bai/qa-sitemap-editorial']);
  console.log('✓ Sitemap emits only public published articles, tracks suspension/restoration, keeps editorial posts, excludes drafts and hidden posts');
}
main().then(() => process.exit(0), e => { console.error(e); process.exit(1); });
