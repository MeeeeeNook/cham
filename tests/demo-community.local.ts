/** Disposable loopback database only; no external network. */
import assert from 'node:assert/strict';
import { eq, inArray } from 'drizzle-orm';
import { db, dbUrl, comments, posts, reactions, settings, users, workshops } from '../src/db';
import { COMMUNITY_RELEASE, COMMUNITY_SLUGS } from '../src/lib/demo-community';
import { seedDemoCommunity } from '../src/lib/demo-community-import';
import { DEMO_GUIDE_AUTHOR } from '../src/lib/demo-guides';
import { SHOPS } from '../src/lib/demo-data';
import { slugify } from '../src/lib/util';

const selected=dbUrl();
assert(selected);
const url = new URL(selected);
assert(url.hostname==='127.0.0.1' && url.port==='5465' && url.pathname==='/cham_community_test');
assert(!process.env.CHAM_DATABASE_URL);
async function main() {
  const records = () => db.select().from(posts).where(inArray(posts.slug,[...COMMUNITY_SLUGS]));
  const marker = async () => (await db.select().from(settings).where(eq(settings.key,COMMUNITY_RELEASE))).length;
  assert.equal((await records()).length,0);
  assert.equal(await marker(),0);
  await assert.rejects(seedDemoCommunity(),/Cannot verify/);
  assert.equal(await marker(),0);
  const [human]=await db.insert(users).values({name:'QA owner',email:'owner@example.invalid',passwordHash:'mock'}).returning();
  const [demo]=await db.insert(workshops).values({name:SHOPS[0].name,slug:slugify(SHOPS[0].name),ownerId:human.id,craft:'gom',address:'QA',province:'QA',phone:'',status:'approved',demo:true}).returning();
  await db.insert(settings).values({key:'demo_4',value:'QA fixture'});
  await db.insert(posts).values({slug:'existing-human-post',kind:'guide',title:'Existing guide',body:'Human content unchanged',authorId:human.id,status:'published',demo:false});
  const humanBefore=(await db.select().from(posts).where(eq(posts.slug,'existing-human-post')))[0];
  process.env.SEED_DEMO_COMMUNITY='0';
  assert((await seedDemoCommunity()).disabled);
  delete process.env.SEED_DEMO_COMMUNITY;
  process.env.VERCEL_ENV='preview';
  assert((await seedDemoCommunity()).disabled);
  assert.equal((await records()).length,0); assert.equal(await marker(),0);
  delete process.env.VERCEL_ENV;
  const result = await seedDemoCommunity();
  assert.equal(result.inserted.length,6);
  assert.equal(result.skipped.length,0);
  assert.equal(await marker(),1);
  const rows=await records();
  assert.equal(rows.length,6);
  assert(rows.every(r=>r.demo && r.status==='published' && r.publishedAt && !r.featured && !r.coverId && !r.workshopId && r.body.includes('Bài biên tập minh họa') && r.bodyEn.includes('Illustrative CHẠM editorial')));
  const [author]=await db.select().from(users).where(eq(users.email,DEMO_GUIDE_AUTHOR.email));
  assert(author?.locked && author.demo && author.guest && author.role==='user' && author.name===DEMO_GUIDE_AUTHOR.name);
  assert(rows.every(r=>r.authorId===author.id));
  assert.equal((await db.select().from(comments)).length,0);
  assert.equal((await db.select().from(reactions)).length,0);
  assert.deepEqual((await db.select().from(posts).where(eq(posts.slug,humanBefore.slug)))[0],humanBefore);
  assert.equal((await seedDemoCommunity()).inserted.length,0);
  assert.deepEqual(await records(),rows);
  await db.delete(posts).where(eq(posts.slug,COMMUNITY_SLUGS[0]));
  assert.equal((await seedDemoCommunity()).inserted.length,0);
  assert.equal((await records()).length,5);
  // Reset test marker/fixture only, never production. Exercise title & slug collisions.
  await db.delete(settings).where(eq(settings.key,COMMUNITY_RELEASE));
  await db.delete(posts).where(inArray(posts.slug,[...COMMUNITY_SLUGS]));
  const [collision]=await db.insert(posts).values({slug:COMMUNITY_SLUGS[0],kind:'community',title:'My human post',body:'Human record',authorId:human.id,status:'draft',demo:false}).returning();
  const [titleCollision]=await db.insert(posts).values({slug:'human-duplicate-title',kind:'guide',title:rows.find(r=>r.slug===COMMUNITY_SLUGS[1])!.title,body:'Human titled',authorId:human.id,status:'published',demo:false}).returning();
  const r2=await seedDemoCommunity(); assert.equal(r2.inserted.length,4); assert.equal(r2.skipped.length,2);
  assert.deepEqual((await db.select().from(posts).where(eq(posts.id,collision.id)))[0],collision);
  assert.deepEqual((await db.select().from(posts).where(eq(posts.id,titleCollision.id)))[0],titleCollision);
  assert.equal(await marker(),1);
  assert.equal((await db.select().from(users).where(eq(users.email,DEMO_GUIDE_AUTHOR.email))).length,1);
  // Existing release marker cannot be used to skip canonical demo guard.
  await db.update(workshops).set({demo:false}).where(eq(workshops.id,demo.id));
  await assert.rejects(seedDemoCommunity(),/Cannot verify/);
  console.log('PASS: 6/6 exact posts, locked author, explicit labels, no comments/reactions, idempotence, deletion not resurrected, human slug/title collision unchanged, preview/off/no-demo gates.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
