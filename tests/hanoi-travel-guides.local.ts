// Disposable loopback DB only, migrated empty cham_hanoi_guides_qa.
// node --require ./scripts/no-server-only.cjs --import tsx tests/hanoi-travel-guides.local.ts
import assert from 'node:assert/strict';
import { readFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { eq, inArray } from 'drizzle-orm';
import { db, dbUrl, images, posts, settings, users, villages, workshops } from '../src/db';
import { readDemoGuideFiles, seedDemoGuides, SOUTH_GUIDE_MARKER } from '../src/lib/demo-guides-import';
import { HANOI_TRAVEL_GUIDE_MARKER, HANOI_TRAVEL_GUIDE_SLUGS } from '../src/lib/hanoi-travel-guide-release';
import { seedHanoiHeritageVillages } from '../src/lib/hanoi-heritage-villages';
import { DEMO_GUIDE_AUTHOR } from '../src/lib/demo-guides';
import { SHOPS } from '../src/lib/demo-data';
import { slugify } from '../src/lib/util';
const url=new URL(dbUrl()||'');assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&url.pathname==='/cham_hanoi_guides_qa','Disposable loopback DB only');
const opt={automatic:true,hanoiTravelRelease:true};
async function main(){
  const guides=await readDemoGuideFiles([join(process.cwd(),'docs/demo-guides/hanoi-travel.json')]);
  const rows=()=>db.select().from(posts).where(inArray(posts.slug,HANOI_TRAVEL_GUIDE_SLUGS));
  const marker=async(key=HANOI_TRAVEL_GUIDE_MARKER)=>(await db.select().from(settings).where(eq(settings.key,key)))[0];
  await assert.rejects(seedDemoGuides(guides,opt),/demo_4/);assert.equal(await marker(),undefined);
  const [human]=await db.insert(users).values({name:'Local QA owner',email:'qa-hanoi-guides@example.invalid',passwordHash:'mock'}).returning();
  await db.insert(workshops).values({name:SHOPS[0].name,slug:slugify(SHOPS[0].name),ownerId:human.id,craft:'gom',address:'QA',province:'Hà Nội',phone:'',status:'approved',demo:true});
  await db.insert(settings).values([{key:'demo_4',value:'fixture'},{key:'demo_guides_20261224_v1',value:'first'},{key:SOUTH_GUIDE_MARKER,value:'south'}]);
  const [phu]=await db.insert(villages).values({slug:'phu-vinh',name:'Phú Vinh',province:'Hà Nội',craft:'may',about:'Owner text',aboutEn:'Owner text EN'}).returning();
  // Missing profile is a deferred release, not a partially linked post or claimed marker.
  const missing=await seedDemoGuides(guides,opt);assert.deepEqual(missing.missingVillages,['kieu-ky','dao-thuc']);assert.equal(await marker(),undefined);assert.equal((await rows()).length,0);assert.equal((await db.select().from(images)).length,0);
  await seedHanoiHeritageVillages();
  const [ky]=await db.select().from(villages).where(eq(villages.slug,'kieu-ky'));
  await db.delete(villages).where(eq(villages.id,ky.id));assert.equal(await seedHanoiHeritageVillages(),0);
  assert.deepEqual((await seedDemoGuides(guides,opt)).missingVillages,['kieu-ky']);assert.equal(await marker(),undefined);
  // Explicit disposable fixture reset only; production seeder never restores it.
  await db.insert(villages).values({...ky,name:'An unrelated owner record'});
  assert.deepEqual((await seedDemoGuides(guides,opt)).missingVillages,['kieu-ky']);assert.equal(await marker(),undefined);
  assert.equal((await db.select().from(villages).where(eq(villages.id,ky.id)))[0].name,'An unrelated owner record');
  await db.update(villages).set({name:ky.name}).where(eq(villages.id,ky.id));
  process.env.SEED_DEMO_GUIDES='0';await assert.rejects(seedDemoGuides(guides,opt),/SEED_DEMO_GUIDES=0/);delete process.env.SEED_DEMO_GUIDES;
  process.env.VERCEL_ENV='preview';assert.equal((await seedDemoGuides(guides,opt)).inserted.length,0);delete process.env.VERCEL_ENV;
  assert.equal(await marker(),undefined);assert.equal((await rows()).length,0);
  await assert.rejects(seedDemoGuides(guides.slice(1),opt),/đúng ba bài/);
  await assert.rejects(seedDemoGuides(guides,{hanoiTravelRelease:true}),/tự động riêng/);
  const path=join(process.cwd(),'public','mau','demo-guides',guides[1].slug+'.jpg'),temp=path+'.test-hidden';
  await rename(path,temp);try{await assert.rejects(seedDemoGuides(guides,opt),/JPEG/)}finally{await rename(temp,path)}
  assert.equal(await marker(),undefined);assert.equal((await rows()).length,0);assert.equal((await db.select().from(images)).length,0);
  const both=await Promise.all([seedDemoGuides(guides,opt),seedDemoGuides(guides,opt)]);
  assert.equal(both.reduce((n,r)=>n+r.inserted.length,0),3);assert(await marker());
  const [author]=await db.select().from(users).where(eq(users.email,DEMO_GUIDE_AUTHOR.email));assert(author?.locked&&author.demo&&author.guest);
  for(const p of await rows()){
    const g=guides.find(g=>g.slug===p.slug)!;
    assert(p.demo&&p.status==='published'&&p.workshopId===null&&p.authorId===author.id&&p.coverId&&p.villageId);
    assert.deepEqual([p.body,p.bodyEn],g.body);assert.equal(p.craft,g.craft);
    const [v]=await db.select().from(villages).where(eq(villages.id,p.villageId));assert.equal(v.slug,g.village);
    const [cover]=await db.select().from(images).where(eq(images.id,p.coverId));assert.deepEqual(cover.bytes,await readFile(join(process.cwd(),'public','mau','demo-guides',g.slug+'.jpg')));assert.equal(cover.ownerId,author.id);assert.equal(cover.secret,false);
  }
  assert.deepEqual((await db.select().from(villages).where(eq(villages.id,phu.id)))[0],phu);
  assert.equal((await marker('demo_guides_20261224_v1'))?.value,'first');assert.equal((await marker(SOUTH_GUIDE_MARKER))?.value,'south');
  await db.delete(posts).where(eq(posts.slug,guides[0].slug));await db.delete(villages).where(eq(villages.slug,'kieu-ky'));
  const repeat=await seedDemoGuides(guides,opt);assert.equal(repeat.inserted.length,0);assert.equal(repeat.missingVillages,undefined);assert.equal((await rows()).length,2);assert.equal(await seedHanoiHeritageVillages(),0);
  // Explicit disposable fixture reset to exercise both existing title and slug collisions.
  await db.insert(villages).values(ky);await db.delete(settings).where(eq(settings.key,HANOI_TRAVEL_GUIDE_MARKER));await db.delete(posts).where(inArray(posts.slug,HANOI_TRAVEL_GUIDE_SLUGS));
  const [titleCollision]=await db.insert(posts).values({slug:'human-hanoi-title',kind:'guide',title:guides[0].title[0],titleEn:'Human',body:'Original human text',status:'draft',demo:false,authorId:human.id}).returning();
  const [slugCollision]=await db.insert(posts).values({slug:guides[1].slug,kind:'guide',title:'Human slug collision',body:'Do not edit',status:'published',demo:false,authorId:human.id}).returning();
  const before=(await db.select().from(images)).length;
  const r=await seedDemoGuides(guides,opt);assert.deepEqual(r.inserted,[guides[2].slug]);assert.deepEqual(r.skipped,[guides[0].slug,guides[1].slug]);assert.equal((await db.select().from(images)).length,before+1);
  assert.deepEqual((await db.select().from(posts).where(eq(posts.id,titleCollision.id)))[0],titleCollision);assert.deepEqual((await db.select().from(posts).where(eq(posts.id,slugCollision.id)))[0],slugCollision);
  console.log('PASS: exact three Hanoi illustrative articles and JPEG bytes, canonical profile IDs, missing-profile deferral, old markers untouched, no preview/off/no-demo writes, missing-cover rollback, concurrent one-shot, no resurrection and human collisions unchanged.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
