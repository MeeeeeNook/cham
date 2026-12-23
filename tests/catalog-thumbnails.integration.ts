/** Seed isolated DB with SEED_DEMO_THUMBNAILS=0 before direct test. No live media. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {and,eq} from 'drizzle-orm';
import sharp from 'sharp';
import {claimRequests, db, dbUrl, images,imageThumbnails,members,passports,productImages,products,recognitions,reports,users,workshops} from '../src/db';
import {catalogThumbnailIds} from '../src/lib/catalog-thumbnails';
import {makeCatalogThumbnail,precomputeCatalogThumbnails,seedDemoCatalogThumbnails} from '../src/lib/precompute-thumbnails';
import {GET} from '../src/app/anh/thu-nho/[product]/[id]/route';
const u=new URL(dbUrl()||'http://invalid');assert.equal(u.hostname,'127.0.0.1');assert.equal(u.pathname,'/cham_thumbnail_test');
assert(!process.env.MEDIA_URL&&!process.env.MEDIA_SECRET);
const get=(product:string,id:string,etag?:string)=>GET(new Request('http://127.0.0.1/anh/thu-nho/'+product+'/'+id,{headers:etag?{'If-None-Match':etag}:{}}),{params:Promise.resolve({product,id})});
async function main(){
 const original=await readFile('public/mau/demo-expansion/product-0-0.jpg');
 const [seller,other]=await db.insert(users).values([{name:'qa-thumb-seller',email:'qa-thumb-seller@example.invalid',passwordHash:'fixture'},{name:'qa-thumb-other',email:'qa-thumb-other@example.invalid',passwordHash:'fixture'}]).returning();
 const [shop]=await db.insert(workshops).values({name:'QA thumbnail shop',slug:'qa-thumbnail-shop',ownerId:seller.id,craft:'gom',province:'Hà Nội',address:'local fixture',phone:'',status:'approved'}).returning();
 await db.insert(members).values({workshopId:shop.id,userId:seller.id,role:'owner'});
 const product=async(name:string,status:'active'|'draft'='active',published=true)=>(await db.insert(products).values({workshopId:shop.id,name,nameEn:name,craft:'gom',slug:name,status,publishedAt:published?new Date():null}).returning())[0];
 const picture=async(name:string,flags:Partial<typeof images.$inferInsert>={},status:'active'|'draft'='active',published=true)=>{
  const p=await product(name,status,published);
  const [i]=await db.insert(images).values({ownerId:seller.id,mime:'image/jpeg',size:original.length,bytes:original,...flags}).returning();
  await db.insert(productImages).values({productId:p.id,imageId:i.id,position:0});
  return {p,i};
 };
 const eligible=await picture('qa-eligible'), fallback=await picture('qa-fallback',{bytes:null}), secret=await picture('qa-secret',{secret:true}), claim=await picture('qa-claim',{claimEvidence:true}), report=await picture('qa-report',{reportEvidence:true}), foreign=await picture('qa-foreign',{ownerId:other.id}), draft=await picture('qa-draft',{},'draft'), unpublished=await picture('qa-unpublished',{},'active',false), oldReport=await picture('qa-old-report'), oldClaim=await picture('qa-old-claim'), recognition=await picture('qa-recognition');
 const [pass]=await db.select().from(passports).limit(1);assert(pass);
 await db.insert(reports).values({reason:'fake',detail:'local fixture',imageId:oldReport.i.id,reporterId:seller.id});
 await db.insert(claimRequests).values({passportId:pass.id,workshopId:pass.workshopId,userId:seller.id,imageId:oldClaim.i.id,note:'legacy shadow fixture'});
 await db.insert(recognitions).values({userId:seller.id,guesses:['test'],chosen:'test',craft:'gom',imageId:recognition.i.id});
 const deny=[fallback,secret,claim,report,foreign,draft,unpublished,oldReport,oldClaim,recognition];
 const preview=await precomputeCatalogThumbnails({limit:100,apply:false});assert(preview.ready>0);assert.equal(preview.inserted,0);assert.equal((await db.select().from(imageThumbnails)).length,0);
 assert.equal(await seedDemoCatalogThumbnails({VERCEL_ENV:'preview'}),null);
 assert.equal(await seedDemoCatalogThumbnails({SEED_DEMO_THUMBNAILS:'0'}),null);
 assert.equal(await seedDemoCatalogThumbnails({CHAM_CARD_THUMBNAILS:'0'}),null);
 assert.equal((await db.select().from(imageThumbnails)).length,0);
 const auto=await seedDemoCatalogThumbnails({});assert(auto&&auto.inserted>0);
 assert.equal((await db.select().from(imageThumbnails).where(eq(imageThumbnails.imageId,eligible.i.id))).length,0);
 const autoRepeat=await seedDemoCatalogThumbnails({});assert.equal(autoRepeat?.inserted,0);
 const applied=await precomputeCatalogThumbnails({limit:100,apply:true});assert(applied.inserted>0);
 const before=await db.query.images.findFirst({where:eq(images.id,eligible.i.id)});assert(before?.bytes?.equals(original));
 const [thumb]=await db.select().from(imageThumbnails).where(eq(imageThumbnails.imageId,eligible.i.id));assert(thumb&&thumb.bytes.length<original.length*.85);
 const meta=await sharp(thumb.bytes).metadata();assert.equal(meta.format,'webp');assert(Math.max(meta.width!,meta.height!)===640&&Math.min(meta.width!,meta.height!)>=560);
 const oldMeta=await sharp(original).metadata();assert(Math.abs(meta.width!/meta.height!-oldMeta.width!/oldMeta.height!)<.003);
 const repeat=await precomputeCatalogThumbnails({limit:100,apply:true});assert.equal(repeat.inserted,0);
 const keys=await catalogThumbnailIds([eligible.p.id,...deny.map(x=>x.p.id)]);assert.deepEqual([...keys],[eligible.p.id+'/'+eligible.i.id]);
 const first=await get(eligible.p.id,eligible.i.id);assert.equal(first.status,200);assert((Buffer.from(await first.arrayBuffer())).equals(thumb.bytes));assert.match(first.headers.get('cache-control')!,/^private, max-age=0, must-revalidate$/);
 const etag=first.headers.get('etag')!;assert(etag);assert.equal((await get(eligible.p.id,eligible.i.id,etag)).status,304);assert.equal((await get(eligible.p.id,eligible.i.id,'W/'+etag)).status,304);
 for(const x of deny){ // Even a malformed manually inserted derivative cannot expand access.
  await db.insert(imageThumbnails).values({imageId:x.i.id,bytes:thumb.bytes,sourceHash:thumb.sourceHash,etag:thumb.etag,width:thumb.width,height:thumb.height}).onConflictDoNothing();
  const r=await get(x.p.id,x.i.id,etag);assert.equal(r.status,404,x.p.name);assert.equal(r.headers.get('cache-control'),'no-store');
 }
 const verifyDenied=async()=>{const r=await get(eligible.p.id,eligible.i.id,etag);assert.equal(r.status,404);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal((await catalogThumbnailIds([eligible.p.id])).size,0);};
 await db.update(products).set({status:'archived'}).where(eq(products.id,eligible.p.id));await verifyDenied();await db.update(products).set({status:'active'}).where(eq(products.id,eligible.p.id));
 await db.update(workshops).set({status:'suspended'}).where(eq(workshops.id,shop.id));await verifyDenied();await db.update(workshops).set({status:'approved'}).where(eq(workshops.id,shop.id));
 await db.update(images).set({secret:true}).where(eq(images.id,eligible.i.id));await verifyDenied();await db.update(images).set({secret:false}).where(eq(images.id,eligible.i.id));
 const [shadow]=await db.insert(reports).values({reason:'fake',detail:'post-creation legacy shadow',imageId:eligible.i.id,reporterId:seller.id}).returning();await verifyDenied();await db.delete(reports).where(eq(reports.id,shadow.id));
 await db.update(productImages).set({position:1}).where(and(eq(productImages.productId,eligible.p.id),eq(productImages.imageId,eligible.i.id)));await verifyDenied();
 await db.delete(productImages).where(and(eq(productImages.productId,eligible.p.id),eq(productImages.imageId,eligible.i.id)));await verifyDenied();await db.insert(productImages).values({productId:eligible.p.id,imageId:eligible.i.id,position:0});
 const changed=Buffer.from(original);changed[changed.length-10]^=1;
 await db.update(images).set({bytes:changed}).where(eq(images.id,eligible.i.id));await verifyDenied();
 await db.update(images).set({bytes:original}).where(eq(images.id,eligible.i.id));assert.equal((await get(eligible.p.id,eligible.i.id,etag)).status,304);
 assert.equal((await get(randomUUID(),eligible.i.id,etag)).status,404);
 process.env.CHAM_CARD_THUMBNAILS='0';await verifyDenied();delete process.env.CHAM_CARD_THUMBNAILS;
 await db.delete(images).where(eq(images.id,eligible.i.id));assert.equal((await db.select().from(imageThumbnails).where(eq(imageThumbnails.imageId,eligible.i.id))).length,0);
 assert.equal(await makeCatalogThumbnail(Buffer.alloc(1024)),null);
 console.log('PASS exact-source precompute preview/apply/repeat, demo-only seed/preview/kill switches, original retained, 640px aspect ratio, smaller WebP; owner/publication/scope gates, foreign/remote/private/legacy malformed derivative denial, fresh ETag recheck, revoke/reorder/detach/source-change and FK cascade.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
