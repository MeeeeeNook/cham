/** Disposable migrated local DB ONLY. */
import assert from 'node:assert/strict';
import { eq, inArray } from 'drizzle-orm';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { db, dbUrl, images, posts, settings, users, villages, workshops } from '../src/db';
import { readEditorialCorrections, applyEditorialCorrections, EDITORIAL_CORRECTION_MARKER } from '../src/lib/demo-editorial-corrections';
import { previewDemoCleanup } from '../src/lib/demo-cleanup';
import { SHOPS } from '../src/lib/demo-data';
import { DEMO_GUIDE_AUTHOR } from '../src/lib/demo-guides';
import { slugify } from '../src/lib/util';
const selected=dbUrl(); assert(selected);
const url=new URL(selected); assert(url.hostname==='127.0.0.1'&&url.port==='5466'&&url.pathname==='/cham_editorial_test'); assert(!process.env.CHAM_DATABASE_URL);
async function main(){
 const list=await readEditorialCorrections();
 const get=(slug:string)=>db.select().from(posts).where(eq(posts.slug,slug)).then(r=>r[0]);
 const getMarker=()=>db.select().from(settings).where(eq(settings.key,EDITORIAL_CORRECTION_MARKER)).then(r=>r.length);
 const [human]=await db.insert(users).values({name:'Local QA',email:'human@example.invalid',passwordHash:'mock'}).returning();
 const [owner]=await db.insert(users).values({...DEMO_GUIDE_AUTHOR,passwordHash:'mock',locked:true,demo:true,guest:true}).returning();
 const [w]=await db.insert(workshops).values({name:SHOPS[0].name,slug:slugify(SHOPS[0].name),ownerId:human.id,craft:'gom',province:'Hà Nội',phone:'',address:'QA',demo:true,status:'approved'}).returning();
 assert.equal((await applyEditorialCorrections()).updated.length,0);assert.equal(await getMarker(),0); // no demo marker
 await db.insert(settings).values(['demo_4','demo_guides_20261224_v1','demo_community_20261224_v1'].map(key=>({key,value:'fixture'})));
 const fixtures=new Map<string,typeof posts.$inferSelect>();
 for(const c of list){
  let villageId:string|null=null;
  if(c.village){const [v]=await db.insert(villages).values({slug:c.village,name:c.village,province:'QA',craft:c.craft}).onConflictDoNothing().returning();villageId=v?.id||(await db.select().from(villages).where(eq(villages.slug,c.village)))[0].id;}
  let coverId:string|null=null;
  if(c.scope!=='community'){const bytes=await readFile(join(process.cwd(),'public','mau',c.scope==='legacy'?'chuong-2.jpg':`demo-guides/${c.slug}.jpg`));const [im]=await db.insert(images).values({mime:'image/jpeg',ownerId:c.scope==='legacy'?null:owner.id,bytes:c.scope==='legacy'?null:bytes,size:bytes.length}).returning();coverId=im.id;}
  const at=new Date(2026,0,1);
  const [p]=await db.insert(posts).values({...c.before,slug:c.slug,kind:c.kind,craft:c.craft,villageId,coverId,authorId:c.scope==='legacy'?null:owner.id,demo:c.scope!=='legacy',status:'published',featured:c.featured,publishedAt:at,createdAt:at,updatedAt:at,views:4}).returning();
  fixtures.set(c.slug,p);
 }
 process.env.SEED_DEMO_EDITORIAL_CORRECTIONS='0'; assert((await applyEditorialCorrections()).disabled);assert.equal(await getMarker(),0);delete process.env.SEED_DEMO_EDITORIAL_CORRECTIONS;
 process.env.VERCEL_ENV='preview';assert((await applyEditorialCorrections()).disabled);assert.equal(await getMarker(),0);delete process.env.VERCEL_ENV;
 const first=await applyEditorialCorrections();assert.equal(first.updated.length,7);assert.equal(await getMarker(),1);
 for(const c of list){
  const p=await get(c.slug), before=fixtures.get(c.slug)!;
  assert.equal(p.body,c.after.body);assert.equal(p.bodyEn,c.after.bodyEn);assert.equal(p.excerpt,c.after.excerpt);assert.equal(p.excerptEn,c.after.excerptEn);
  assert.deepEqual({...p,body:before.body,bodyEn:before.bodyEn,excerpt:before.excerpt,excerptEn:before.excerptEn,updatedAt:before.updatedAt},before);
 }
 // Fifth-release cleanup retention must still recognise all seven repaired rows,
 // even though the six new originals are demo=true and the legacy original is demo=false.
 const preview=await previewDemoCleanup();
 assert.equal(preview.counts.editorialRetained,7);
 assert.equal(preview.counts.editorialAccountsRetained,1);
 assert(!preview.targets.some(x=>x.kind==='posts'&&list.some(c=>c.after.title===x.label)));
 assert.equal((await applyEditorialCorrections()).updated.length,0);
 await db.delete(posts).where(eq(posts.slug,list[0].slug));
 assert.equal((await applyEditorialCorrections()).updated.length,0);assert.equal(await get(list[0].slug),undefined);
 // Reset disposable fixture only to exercise every non-match guard.
 await db.delete(settings).where(eq(settings.key,EDITORIAL_CORRECTION_MARKER));
 await db.delete(posts).where(inArray(posts.slug,list.map(c=>c.slug)));
 for(const p of fixtures.values())await db.insert(posts).values(p);
 const [a,b,c,d,e,f,g]=list;
 await db.delete(posts).where(eq(posts.slug,a.slug)); // deleted
 await db.update(posts).set({title:'Human renamed title'}).where(eq(posts.slug,b.slug));
 await db.update(posts).set({bodyEn:'Human updated content'}).where(eq(posts.slug,c.slug));
 await db.update(posts).set({authorId:human.id,demo:false}).where(eq(posts.slug,d.slug)); // human collision
 await db.update(posts).set({featured:true}).where(eq(posts.slug,e.slug));
 await db.update(posts).set({coverId:null}).where(eq(posts.slug,f.slug));
 await db.update(posts).set({updatedAt:new Date()}).where(eq(posts.slug,g.slug));
 const untouched=await db.select().from(posts).orderBy(posts.slug);
 const second=await applyEditorialCorrections();assert.equal(second.updated.length,0);assert.equal(second.skipped.length,7);
 assert.deepEqual(await db.select().from(posts).orderBy(posts.slug),untouched);
 assert.equal(await getMarker(),1);
 console.log('PASS 7/7 exact repairs, preserved IDs/owners/images/metadata/views, fifth cleanup retains repaired editorials, all 7 edited/collision/missing guard cases, preview/off/no-demo, one-shot/deletion non-resurrection.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
