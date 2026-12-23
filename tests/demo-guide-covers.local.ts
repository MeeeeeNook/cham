// Run only on a disposable empty local DB after migrating and explicitly seeding demo_4.
// DATABASE_URL=postgres://postgres@127.0.0.1:5455/cham_cover_qa node --require ./scripts/no-server-only.cjs --import tsx tests/demo-guide-covers.local.ts
import assert from 'node:assert/strict';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { eq, sql } from 'drizzle-orm';
import { db, dbUrl, images, posts, settings, users } from '../src/db';
import { readDemoGuideFiles, seedDemoGuides } from '../src/lib/demo-guides-import';
import { DEMO_GUIDE_AUTHOR } from '../src/lib/demo-guides';
const selectedUrl = dbUrl();
assert(selectedUrl, 'Explicit disposable local connection required');
const url = new URL(selectedUrl);
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname) && url.pathname === '/cham_cover_qa', 'Disposable local DB only');
const sum = async () => ({ users: +(await db.select({ n: sql<number>`count(*)` }).from(users))[0].n, posts: +(await db.select({ n: sql<number>`count(*)` }).from(posts))[0].n, images: +(await db.select({ n: sql<number>`count(*)` }).from(images))[0].n });
async function main() {
  const guides = await readDemoGuideFiles(['travel.json','consumer.json','consumer-extra.json','diy.json'].map(f=>join(process.cwd(),'docs','demo-guides',f)));
  assert.equal(guides.length,15);
  const marker = async () => (await db.select().from(settings).where(eq(settings.key,'demo_guides_20261224_v1'))).length;
  assert.equal(await marker(),0);
  const before = await sum(), extra = {...guides[0], slug:'qa-required-cover-missing', title:['QA thử ảnh bị thiếu','QA missing cover fixture'] as [string,string]};
  await assert.rejects(seedDemoGuides([...guides,extra], { automatic:true }),/qa-required-cover-missing/); assert.deepEqual(await sum(),before); assert.equal(await marker(),0);
  const invalid = join(process.cwd(),'public','mau','demo-guides',`${extra.slug}.jpg`);
  await writeFile(invalid, Buffer.from([0xff,0xd8,0xff,0xd9]), {flag:'wx'});
  try { await assert.rejects(seedDemoGuides([...guides,extra]), /không hợp lệ/); assert.deepEqual(await sum(),before); } finally { await unlink(invalid); }
  await assert.rejects(seedDemoGuides([{...extra,slug:'../../evil'}]), /slug/); assert.deepEqual(await sum(),before);
  const result = await seedDemoGuides(guides, { automatic:true }); assert.equal(await marker(),1); assert.deepEqual(result.inserted.sort(),guides.map(g=>g.slug).sort()); assert.equal(result.skipped.length,0);
  const records = await db.select({ slug:posts.slug, authorId:posts.authorId, coverId:posts.coverId, owner:images.ownerId, mime:images.mime, bytes:images.bytes, size:images.size, secret:images.secret, published:posts.status, demo:posts.demo }).from(posts).innerJoin(users,eq(posts.authorId,users.id)).innerJoin(images,eq(posts.coverId,images.id)).where(eq(users.email,DEMO_GUIDE_AUTHOR.email));
  assert.equal(records.length,15); assert.equal(new Set(records.map(r=>r.coverId)).size,15);
  for (const r of records) { const expected=await readFile(join(process.cwd(),'public','mau','demo-guides',`${r.slug}.jpg`)); assert.deepEqual(r.bytes,expected,r.slug); assert.equal(r.size,expected.length); assert.equal(r.mime,'image/jpeg'); assert.equal(r.owner,r.authorId); assert.equal(r.secret,false); assert.equal(r.published,'published'); assert.equal(r.demo,true); }
  const inserted = await sum(); assert.deepEqual(inserted,{users:before.users+1,posts:before.posts+15,images:before.images+15});
  const again = await seedDemoGuides(guides, { automatic:true }); assert.equal(again.inserted.length,0); assert.equal(again.skipped.length,15); assert.deepEqual(await sum(),inserted);
  await db.delete(posts).where(eq(posts.slug,guides[0].slug));
  const deleted = await sum();
  assert.equal((await seedDemoGuides(guides, { automatic:true })).inserted.length,0); assert.deepEqual(await sum(),deleted);
  assert.equal((await db.select().from(posts).where(eq(posts.slug,guides[0].slug))).length,0);
  // Explicit CLI import may deliberately add a missing guide.
  assert.equal((await seedDemoGuides(guides)).inserted.length,1);
  // Legacy manual import already present: a first automatic run records the
  // release without modifying any of the existing articles or images.
  await db.delete(settings).where(eq(settings.key,'demo_guides_20261224_v1'));
  const manualBefore = await sum();
  const adopted = await seedDemoGuides(guides, { automatic:true });
  assert.equal(adopted.inserted.length,0); assert.equal(adopted.skipped.length,15);
  assert.equal(await marker(),1); assert.deepEqual(await sum(),manualBefore);
  // Existing human content with matching title is skipped without touching any record or reading a cover file.
  const [human] = await db.select({id:users.id}).from(users).where(eq(users.demo,false)).limit(1);
  if (!human) throw new Error('Seed a local human fixture before running tests.');
  const [p] = await db.insert(posts).values({slug:'qa-human-collision',kind:'guide',authorId:human.id,title:'QA human collision',titleEn:'QA human collision EN',body:'existing content',status:'draft',demo:false}).returning();
  const prior = await sum(); const collision = await seedDemoGuides([{...extra,slug:'qa-other-slug',title:[p.title,p.titleEn]}]); assert.equal(collision.inserted.length,0); assert.deepEqual(await sum(),prior); assert.deepEqual((await db.select().from(posts).where(eq(posts.id,p.id)))[0],p);
  console.log('✓ missing/invalid image/path traversal rolls back; 15 exact cover byte matches; atomic auto marker + rollback; deleted guide not restored on builds; explicit import; human content unchanged');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
