// Isolated disposable fixture only; no real account or production connection.
import assert from 'node:assert/strict';
import { eq, asc } from 'drizzle-orm';
import { db, dbUrl, inquiries, passports, products, settings, workshops } from '@/db';
import { seedDemo } from '@/lib/demo';
import { SHOPS } from '@/lib/demo-data';
import { PRODUCT_SAFETY_MARKER, readProductSafetyManifest, repairDemoProductSafety } from '@/lib/demo-product-safety';
import { previewDemoCleanup } from '@/lib/demo-cleanup';
const u=new URL(dbUrl()!);
assert.equal(u.hostname,'127.0.0.1');assert.equal(u.port,'5498');assert(['cham_product_safety_upgrade','cham_product_safety_fresh'].includes(u.pathname.slice(1)));
assert(!Object.keys(process.env).some(k=>/^CHAM.*_URL/.test(k)&&process.env[k]));assert(!process.env.MEDIA_URL);
const primary=async()=>db.select().from(products).orderBy(asc(products.id));
const asks=async()=>db.select().from(inquiries).orderBy(asc(inquiries.id));
const snapshots=async()=>db.select().from(passports).orderBy(asc(passports.id));
const marker=async()=>db.select().from(settings).where(eq(settings.key,PRODUCT_SAFETY_MARKER)).then(r=>r[0]);
async function main(){
  const m=await readProductSafetyManifest();
  assert.equal((await repairDemoProductSafety()).updated.length,0);assert.equal(await marker(),undefined);
  const fresh=u.pathname.endsWith('fresh'),fixed=SHOPS.slice();
  if(!fresh)SHOPS.splice(0,SHOPS.length,...m.allOriginalCanonicalShops);
  await seedDemo();
  SHOPS.splice(0,SHOPS.length,...fixed);
  await db.insert(settings).values({key:'demo_4',value:'synthetic local seed'});
  const before=await primary(),answers=await asks(),signed=await snapshots();
  const beforeMap=new Map(before.map(p=>[p.slug,p]));
  process.env.SEED_DEMO_PRODUCT_SAFETY='0';assert((await repairDemoProductSafety()).disabled);delete process.env.SEED_DEMO_PRODUCT_SAFETY;
  process.env.VERCEL_ENV='preview';assert((await repairDemoProductSafety()).disabled);delete process.env.VERCEL_ENV;
  assert.equal(await marker(),undefined);assert.deepEqual(await primary(),before);assert.deepEqual(await asks(),answers);
  const results=await Promise.all([repairDemoProductSafety(),repairDemoProductSafety()]);
  const r=results.find(x=>x.updated.length||x.skipped.length)!;assert(await marker());
  console.log('guard results:',r.updated.length,r.answers.length,r.skipped.length);
  assert.equal(r.updated.length,fresh?0:17,JSON.stringify(r));assert.equal(r.answers.length,fresh?0:9);
  assert.deepEqual(await snapshots(),signed);
  const newRows=await primary(),newAsks=await asks();
  for(const p of newRows){
    const prior=beforeMap.get(p.slug)!;const c=m.rows.find(x=>x.productSlug===p.slug);
    const expected={...prior};
    if(c&&!fresh)for(const [key,change] of Object.entries(c.changes)){if(key==='ocop')expected.ocop=null;else{const a=change.after as [string,string];Object.assign(expected,{[key]:a[0],[key+'En']:a[1]});}}
    assert.deepEqual(p,expected,'Unexpected change '+p.slug);
    if(c){for(const [key,change] of Object.entries(c.changes)){if(key==='ocop')assert.equal(p.ocop,null);else{const a=change.after as [string,string];assert.equal(p[key as keyof typeof p],a[0]);assert.equal(p[(key+'En') as keyof typeof p],a[1]);}}}
  }
  for(const a of newAsks){const prior=answers.find(x=>x.id===a.id)!;const c=m.qas.find(x=>x.beforeCanonical[1]===prior.message&&x.beforeCanonical[3]===prior.name);assert.deepEqual(a,{...prior,reply:c?c.replyAfter:prior.reply});}
  assert.equal((await repairDemoProductSafety()).updated.length,0);
  const preview=await previewDemoCleanup();assert(preview.counts.shops>=5);assert(!preview.blockers.inquiry);
  if(!fresh){
    // Restore only the synthetic fixture's saved rows so all skip branches are testable.
    for(const p of before)await db.update(products).set(p).where(eq(products.id,p.id));
    for(const q of answers)await db.update(inquiries).set(q).where(eq(inquiries.id,q.id));
    await db.delete(settings).where(eq(settings.key,PRODUCT_SAFETY_MARKER));
    const [deleted,edited,shopChanged,answerChanged,collision]=m.rows.slice(0,5);
    const old=beforeMap.get(deleted.productSlug)!;
    await db.delete(products).where(eq(products.id,old.id));
    await db.update(products).set({usage:'Seller revised care'}).where(eq(products.slug,edited.productSlug));
    const real=beforeMap.get(shopChanged.productSlug)!;
    await db.update(workshops).set({demo:false}).where(eq(workshops.id,real.workshopId));
    // Mark a seller-authored response on a still-matching product in a different demo shop.
    const qr=m.qas.find(x=>x.productSlug===collision.productSlug)!;
    const q=answers.find(x=>x.message===qr.beforeCanonical[1])!;
    await db.update(inquiries).set({reply:'Seller answer must remain unchanged'}).where(eq(inquiries.id,q.id));
    await db.update(products).set({updatedAt:new Date(beforeMap.get(answerChanged.productSlug)!.updatedAt.getTime()+60e3)}).where(eq(products.slug,answerChanged.productSlug));
    const beforeSkip=await primary(),beforeSigned=await snapshots();
    const skip=await repairDemoProductSafety();
    assert(skip.skipped.includes(deleted.productSlug));assert(skip.skipped.includes(edited.productSlug));assert(skip.skipped.includes(shopChanged.productSlug));assert(skip.skipped.includes(answerChanged.productSlug));
    assert(!await db.query.products.findFirst({where:eq(products.slug,deleted.productSlug)}));
    for(const p of beforeSkip.filter(p=>skip.skipped.includes(p.slug!)))assert.deepEqual(await db.query.products.findFirst({where:eq(products.id,p.id)}),p);
    assert.equal((await db.query.inquiries.findFirst({where:eq(inquiries.id,q.id)}))?.reply,'Seller answer must remain unchanged');
    assert.deepEqual(await snapshots(),beforeSigned);
    assert.equal((await repairDemoProductSafety()).updated.length,0);
    console.log('PASS removed, edited, non-demo and altered-date products skipped; changed seller reply retained.');
  }
  console.log('PASS product safety '+(fresh?'fresh':'upgrade')+' canonical fields, 9 replies, signed snapshots, marker/preview/off/repeat, cleanup.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
