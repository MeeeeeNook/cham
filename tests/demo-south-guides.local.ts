/** Disposable loopback fixture only. Existing 15-guide marker must remain untouched. */
import assert from 'node:assert/strict';
import { readFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { eq, inArray } from 'drizzle-orm';
import { db, dbUrl, images, posts, settings, users, villages, workshops } from '../src/db';
import { readDemoGuideFiles, seedDemoGuides, SOUTH_GUIDE_MARKER, SOUTH_GUIDE_SLUGS } from '../src/lib/demo-guides-import';
import { DEMO_GUIDE_AUTHOR } from '../src/lib/demo-guides';
import { SHOPS } from '../src/lib/demo-data';
import { slugify } from '../src/lib/util';
import { seedRegionalVillages } from '../src/lib/regional-villages';
const target=new URL(dbUrl() || '');
assert.equal(target.hostname,'127.0.0.1'); assert.equal(target.port,'5468'); assert.equal(target.pathname,'/cham_south_test');
assert(!process.env.CHAM_DATABASE_URL);
const opt = { automatic:true, southRelease:true };
async function main(){
  const guides=await readDemoGuideFiles([join(process.cwd(),'docs','demo-guides','south.json')]);
  const rows=()=>db.select().from(posts).where(inArray(posts.slug,[...SOUTH_GUIDE_SLUGS]));
  const marker=async()=> (await db.select().from(settings).where(eq(settings.key,SOUTH_GUIDE_MARKER))).length;
  await assert.rejects(seedDemoGuides(guides,opt),/demo_4/);assert.equal(await marker(),0);
  await seedRegionalVillages();
  const [human]=await db.insert(users).values({name:'QA owner',email:'qa-south@example.invalid',passwordHash:'mock'}).returning();
  await db.insert(workshops).values({name:SHOPS[0].name,slug:slugify(SHOPS[0].name),ownerId:human.id,craft:'gom',address:'QA',province:'QA',phone:'',status:'approved',demo:true});
  await db.insert(settings).values([{key:'demo_4',value:'fixture'},{key:'demo_guides_20261224_v1',value:'original-marker'}]);
  const [original]=await db.insert(posts).values({slug:'hanoi-chuong-quat-dong',kind:'travel',title:'Prior guide from original release',body:'An unchanged earlier guide',status:'published',demo:true,authorId:human.id}).returning();
  const [humanPost]=await db.insert(posts).values({slug:'south-human',kind:'guide',title:'Human post',body:'Human record unchanged',status:'published',demo:false,authorId:human.id}).returning();
  process.env.SEED_DEMO_GUIDES='0';await assert.rejects(seedDemoGuides(guides,opt),/SEED_DEMO_GUIDES=0/);delete process.env.SEED_DEMO_GUIDES;
  process.env.VERCEL_ENV='preview';assert.equal((await seedDemoGuides(guides,opt)).inserted.length,0);delete process.env.VERCEL_ENV;
  assert.equal(await marker(),0);assert.equal((await rows()).length,0);
  await assert.rejects(seedDemoGuides(guides.slice(1),opt),/đúng ba bài/);assert.equal(await marker(),0);
  const path=join(process.cwd(),'public','mau','demo-guides',`${guides[1].slug}.jpg`), temp=path+'.test-hidden';
  await rename(path,temp);try{await assert.rejects(seedDemoGuides(guides,opt),/JPEG/)}finally{await rename(temp,path)}
  assert.equal(await marker(),0);assert.equal((await rows()).length,0);assert.equal((await db.select().from(images)).length,0);
  const release=await seedDemoGuides(guides,opt);assert.deepEqual(release.inserted.sort(),[...SOUTH_GUIDE_SLUGS].sort());assert.equal(await marker(),1);
  const [author]=await db.select().from(users).where(eq(users.email,DEMO_GUIDE_AUTHOR.email));assert(author?.locked&&author.demo&&author.guest);
  for(const p of await rows()){
    assert(p.demo&&p.status==='published'&&p.authorId===author.id&&p.coverId&&p.villageId);
    const [cover]=await db.select().from(images).where(eq(images.id,p.coverId));
    assert.deepEqual(cover.bytes,await readFile(join(process.cwd(),'public','mau','demo-guides',`${p.slug}.jpg`)));assert.equal(cover.ownerId,author.id);assert.equal(cover.secret,false);
    const [v]=await db.select().from(villages).where(eq(villages.id,p.villageId));assert.equal(v.slug,guides.find(g=>g.slug===p.slug)?.village);
  }
  assert.deepEqual((await db.select().from(posts).where(eq(posts.id,original.id)))[0],original);assert.deepEqual((await db.select().from(posts).where(eq(posts.id,humanPost.id)))[0],humanPost);
  const [oldMarker]=await db.select().from(settings).where(eq(settings.key,'demo_guides_20261224_v1'));assert.equal(oldMarker.value,'original-marker');
  assert.equal((await seedDemoGuides(guides,opt)).inserted.length,0);
  await db.delete(posts).where(eq(posts.slug,SOUTH_GUIDE_SLUGS[0]));assert.equal((await seedDemoGuides(guides,opt)).inserted.length,0);assert.equal((await rows()).length,2);
  // Existing human title collision remains unchanged even on the first southern release.
  await db.delete(settings).where(eq(settings.key,SOUTH_GUIDE_MARKER));await db.delete(posts).where(inArray(posts.slug,[...SOUTH_GUIDE_SLUGS]));
  const [collision]=await db.insert(posts).values({slug:'human-south-title',kind:'guide',title:guides[0].title[0],titleEn:guides[0].title[1],body:'Original human text',status:'draft',demo:false,authorId:human.id}).returning();
  const r=await seedDemoGuides(guides,opt);assert.equal(r.inserted.length,2);assert.deepEqual(r.skipped,[guides[0].slug]);assert.deepEqual((await db.select().from(posts).where(eq(posts.id,collision.id)))[0],collision);
  console.log('PASS: 3 exact illustrated south guides; independent atomic marker, no preview/off/no-demo writes, missing-cover rollback, exact JPEG and village binding, no resurrection, original 15 marker and human posts untouched.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
