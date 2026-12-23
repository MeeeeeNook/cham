/** Disposable database ONLY. The exact DB guard must match before any writes. */
import assert from 'node:assert/strict';
import { eq, inArray } from 'drizzle-orm';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { db, dbUrl, images, posts, settings, users, villages, workshops } from '../src/db';
import { readLegacyEditorialCorrections, applyLegacyEditorialCorrections, LEGACY_EDITORIAL_CORRECTION_MARKER } from '../src/lib/demo-legacy-editorial-corrections';
import { EDITORIAL_CORRECTION_MARKER } from '../src/lib/demo-editorial-corrections';
import { previewDemoCleanup } from '../src/lib/demo-cleanup';
import { SHOPS } from '../src/lib/demo-data';
import { slugify } from '../src/lib/util';
const selected=dbUrl(); assert(selected);
const url=new URL(selected);assert(url.hostname==='127.0.0.1'&&url.port==='5488'&&url.pathname==='/cham_legacy_editorial_test');assert(!process.env.CHAM_DATABASE_URL);
async function main(){
  const list=await readLegacyEditorialCorrections(), slugs=list.map(x=>x.slug);
  const get=(slug:string)=>db.select().from(posts).where(eq(posts.slug,slug)).then(r=>r[0]);
  const marker=(key=LEGACY_EDITORIAL_CORRECTION_MARKER)=>db.select().from(settings).where(eq(settings.key,key)).then(r=>r[0]);
  const [human]=await db.insert(users).values({name:'Local QA',email:'human@example.invalid',passwordHash:'mock'}).returning();
  const [shop]=await db.insert(workshops).values({name:SHOPS[0].name,slug:slugify(SHOPS[0].name),ownerId:human.id,craft:'gom',province:'Hà Nội',phone:'',address:'QA',demo:true,status:'approved'}).returning();
  assert.equal((await applyLegacyEditorialCorrections()).updated.length,0);assert.equal(await marker(),undefined);
  await db.insert(settings).values([{key:'demo_4',value:'fixture'},{key:EDITORIAL_CORRECTION_MARKER,value:'v1 must remain unchanged'}]);
  const oldV1=await marker(EDITORIAL_CORRECTION_MARKER);
  await db.update(workshops).set({demo:false}).where(eq(workshops.id,shop.id));
  assert.equal((await applyLegacyEditorialCorrections()).updated.length,0);assert.equal(await marker(),undefined);
  await db.update(workshops).set({demo:true}).where(eq(workshops.id,shop.id));
  const fixtures=new Map<string,typeof posts.$inferSelect>();
  for(const [i,c] of list.entries()){
    let villageId:string|null=null;
    if(c.village){
      const [v]=await db.insert(villages).values({slug:c.village,name:c.village,province:'QA',craft:c.craft}).onConflictDoNothing().returning();
      villageId=v?.id||(await db.select().from(villages).where(eq(villages.slug,c.village)))[0].id;
    }
    const bytes=await readFile(join(process.cwd(),'public','mau',c.cover));
    const [im]=await db.insert(images).values({mime:'image/jpeg',ownerId:null,bytes:i%2?null:bytes,size:bytes.length}).returning();
    const at=new Date(2026,0,1);
    const [p]=await db.insert(posts).values({...c.before,slug:c.slug,kind:c.kind,craft:c.craft,villageId,coverId:im.id,authorId:null,demo:false,status:'published',featured:c.featured,publishedAt:at,createdAt:at,updatedAt:at,views:4}).returning();
    fixtures.set(c.slug,p);
  }
  process.env.SEED_DEMO_LEGACY_EDITORIAL_CORRECTIONS='0'; assert((await applyLegacyEditorialCorrections()).disabled);assert.equal(await marker(),undefined);delete process.env.SEED_DEMO_LEGACY_EDITORIAL_CORRECTIONS;
  process.env.VERCEL_ENV='preview';assert((await applyLegacyEditorialCorrections()).disabled);assert.equal(await marker(),undefined);delete process.env.VERCEL_ENV;
  // Concurrent callers can claim marker only once.
  const first=await Promise.all([applyLegacyEditorialCorrections(),applyLegacyEditorialCorrections()]);assert.equal(first.reduce((n,r)=>n+r.updated.length,0),7);
  assert(await marker());assert.deepEqual(await marker(EDITORIAL_CORRECTION_MARKER),oldV1);
  for(const c of list){
    const p=await get(c.slug),before=fixtures.get(c.slug)!;
    assert.equal(p.body,c.after.body);assert.equal(p.bodyEn,c.after.bodyEn);assert.equal(p.excerpt,c.after.excerpt);assert.equal(p.excerptEn,c.after.excerptEn);
    assert.deepEqual({...p,body:before.body,bodyEn:before.bodyEn,excerpt:before.excerpt,excerptEn:before.excerptEn,updatedAt:before.updatedAt},before);
  }
  const preview=await previewDemoCleanup();
  assert.equal(preview.counts.editorialRetained,7);assert(!preview.targets.some(x=>x.kind==='posts'&&list.some(c=>c.after.title===x.label)));
  assert.equal((await applyLegacyEditorialCorrections()).updated.length,0);
  // Fresh seed ships the corrected bodies. Exact before requirement must skip these even with an unclaimed marker.
  await db.delete(settings).where(eq(settings.key,LEGACY_EDITORIAL_CORRECTION_MARKER));
  for(const c of list)await db.update(posts).set({updatedAt:fixtures.get(c.slug)!.createdAt}).where(eq(posts.slug,c.slug));
  const fresh=await db.select().from(posts).orderBy(posts.slug);
  const already=await applyLegacyEditorialCorrections();assert.equal(already.updated.length,0);assert.equal(already.skipped.length,7);
  assert.deepEqual(await db.select().from(posts).orderBy(posts.slug),fresh);
  await db.delete(posts).where(eq(posts.slug,list[0].slug));assert.equal((await applyLegacyEditorialCorrections()).updated.length,0);assert.equal(await get(list[0].slug),undefined);
  // Reset disposable fixtures only. Seven independent non-match guards.
  await db.delete(settings).where(eq(settings.key,LEGACY_EDITORIAL_CORRECTION_MARKER));
  await db.delete(posts).where(inArray(posts.slug,slugs));
  for(const p of fixtures.values())await db.insert(posts).values(p);
  const [a,b,c,d,e,f,g]=list;
  await db.delete(posts).where(eq(posts.slug,a.slug));
  await db.update(posts).set({title:'Human renamed title'}).where(eq(posts.slug,b.slug));
  await db.update(posts).set({bodyEn:'Human updated content'}).where(eq(posts.slug,c.slug));
  await db.update(posts).set({authorId:human.id,demo:false}).where(eq(posts.slug,d.slug));
  await db.update(posts).set({featured:!e.featured}).where(eq(posts.slug,e.slug));
  await db.update(images).set({secret:true}).where(eq(images.id,fixtures.get(f.slug)!.coverId!));
  await db.update(posts).set({updatedAt:new Date()}).where(eq(posts.slug,g.slug));
  const untouched=await db.select().from(posts).orderBy(posts.slug);
  const second=await applyLegacyEditorialCorrections();assert.equal(second.updated.length,0);assert.equal(second.skipped.length,7);
  assert.deepEqual(await db.select().from(posts).orderBy(posts.slug),untouched);
  assert.deepEqual(await marker(EDITORIAL_CORRECTION_MARKER),oldV1);assert(await marker());
  console.log('PASS 7 exact v2 repairs, concurrent one-shot, preserved v1 marker, IDs/owners/images/metadata/views, cleanup retention, 7 unchanged guarded cases, preview/off/no-demo/deletion non-resurrection');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
