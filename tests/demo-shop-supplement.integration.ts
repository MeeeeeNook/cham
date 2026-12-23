/** Local disposable database only. Prepare with SEED_DEMO_SHOP_SUPPLEMENT=0
 * SEED_DEMO=1 npm run db:seed, then same flag on second seed. */
import assert from 'node:assert/strict';
import { and,eq,inArray,sql } from 'drizzle-orm';
import { db,dbUrl,images,members,posts,productImages,products,settings,users,workshops } from '@/db';
import { seedDemoShopSupplement } from '@/lib/demo-shop-supplement-import';
import { SHOP_SUPPLEMENT_RELEASE,SUPPLEMENT_SHOPS } from '@/lib/demo-shop-supplement';
import { previewDemoCleanup,executeDemoCleanup } from '@/lib/demo-cleanup';
import { DEMO_GUIDE_AUTHOR } from '@/lib/demo-guides';
async function main(){
 const target=new URL(dbUrl()||'http://invalid');assert.equal(target.hostname,'127.0.0.1');assert.equal(target.pathname,'/cham_shop_supplement_test');assert(!process.env.CHAM_DATABASE_URL);
 const marker=()=>db.query.settings.findFirst({where:eq(settings.key,SHOP_SUPPLEMENT_RELEASE)});
 const getProducts=()=>db.select().from(products).where(inArray(products.slug,SUPPLEMENT_SHOPS.map(s=>s.productSlug))).orderBy(products.slug);
 const getPosts=()=>db.select().from(posts).where(inArray(posts.slug,SUPPLEMENT_SHOPS.map(s=>s.journalSlug))).orderBy(posts.slug);
 const snapshot=async()=>{const r=await db.execute<{k:string;n:number}>(sql`select 'users' k,count(*)::int n from cham.users union all select 'workshops',count(*)::int from cham.workshops union all select 'products',count(*)::int from cham.products union all select 'posts',count(*)::int from cham.posts union all select 'images',count(*)::int from cham.images union all select 'scans',count(*)::int from cham.scans union all select 'comments',count(*)::int from cham.comments union all select 'reactions',count(*)::int from cham.reactions union all select 'orders',count(*)::int from cham.orders union all select 'audits',count(*)::int from cham.audits union all select 'notifications',count(*)::int from cham.notifications union all select 'passports',count(*)::int from cham.passports union all select 'reviews',count(*)::int from cham.reviews`);return Object.fromEntries(r.rows.map(x=>[x.k,x.n]));};
 const noChange=async()=>{const b=await snapshot(),r=await seedDemoShopSupplement();assert.equal(r.status,'deferred',JSON.stringify(r));assert(!await marker());assert.deepEqual(await snapshot(),b);};
 assert(!await marker());assert.equal((await getProducts()).length,0);assert.equal((await getPosts()).length,0);
 const before=await snapshot();assert.equal(before.products,32);
 process.env.SEED_DEMO_SHOP_SUPPLEMENT='0';assert.equal((await seedDemoShopSupplement()).status,'disabled');assert.deepEqual(await snapshot(),before);
 process.env.SEED_DEMO_SHOP_SUPPLEMENT='1';process.env.VERCEL_ENV='preview';assert.equal((await seedDemoShopSupplement()).status,'disabled');delete process.env.VERCEL_ENV;
 const [owner]=await db.select().from(users).where(eq(users.email,SUPPLEMENT_SHOPS[0].ownerEmail));
 const [shop]=await db.select().from(workshops).where(eq(workshops.slug,SUPPLEMENT_SHOPS[0].shopSlug));assert(owner&&shop);
 const [link]=await db.select().from(products).where(eq(products.slug,SUPPLEMENT_SHOPS[0].shopSlug+'-1'));assert(link);
 const [pending]=await db.select().from(products).where(eq(products.status,'pending'));assert(pending);
 const [pendingPost]=await db.insert(posts).values({slug:'qa-pending-seller-draft',kind:'story',title:'QA preserve pending seller draft',body:'Existing draft, preserve exactly.',authorId:owner.id,workshopId:shop.id,status:'pending'}).returning();
 // Production adopted demo identities may be unlocked; no mutation by importer.
 await db.update(users).set({locked:false}).where(eq(users.id,owner.id));
 const [unlocked]=await db.select().from(users).where(eq(users.id,owner.id));
 // Deferral cases each must roll back the one-shot marker and leave all rows unchanged.
 await db.update(workshops).set({demo:false}).where(eq(workshops.id,shop.id));await noChange();await db.update(workshops).set({demo:true}).where(eq(workshops.id,shop.id));
 await db.update(users).set({guest:true}).where(eq(users.id,owner.id));await noChange();await db.update(users).set({guest:false}).where(eq(users.id,owner.id));
 await db.update(members).set({role:'staff'}).where(and(eq(members.userId,owner.id),eq(members.workshopId,shop.id)));await noChange();await db.update(members).set({role:'owner'}).where(and(eq(members.userId,owner.id),eq(members.workshopId,shop.id)));
 await db.update(products).set({dimensions:'QA changed dimensions'}).where(eq(products.id,link.id));await noChange();await db.update(products).set({dimensions:link.dimensions}).where(eq(products.id,link.id));
 const [collision]=await db.insert(posts).values({slug:SUPPLEMENT_SHOPS[0].journalSlug,kind:'story',title:'Existing collision',body:'Do not change me',authorId:owner.id,workshopId:shop.id,status:'pending'}).returning();
 await noChange();assert.deepEqual(await db.query.posts.findFirst({where:eq(posts.id,collision.id)}),collision);await db.delete(posts).where(eq(posts.id,collision.id));
 const [pc]=await db.insert(products).values({slug:SUPPLEMENT_SHOPS[0].productSlug,workshopId:shop.id,name:'Existing pending product collision',craft:shop.craft,status:'pending'}).returning();
 await noChange();assert.deepEqual(await db.query.products.findFirst({where:eq(products.id,pc.id)}),pc);await db.delete(products).where(eq(products.id,pc.id));
 const base=await snapshot();
 const parallel=await Promise.all([seedDemoShopSupplement(),seedDemoShopSupplement()]);assert.deepEqual(parallel.map(x=>x.status).sort(),['already','inserted']);assert(await marker());
 const after=await snapshot();for(const [k,n] of Object.entries(base))assert.equal(after[k],n+(['products','posts','images'].includes(k)?5:0),k);
 assert.deepEqual(await db.query.users.findFirst({where:eq(users.id,owner.id)}),unlocked);
 assert.deepEqual(await db.query.posts.findFirst({where:eq(posts.id,pendingPost.id)}),pendingPost);assert.deepEqual(await db.query.products.findFirst({where:eq(products.id,pending.id)}),pending);
 const ps=await getProducts(),js=await getPosts();assert.equal(ps.length,5);assert.equal(js.length,5);
 for(const p of ps){assert(p.name.endsWith(' (minh họa)')&&p.nameEn.endsWith(' (demo)'));assert.equal(p.artisanId,null);assert.equal(p.forSale,false);assert.equal(p.stock,0);assert.equal(p.price,null);assert.equal(p.submittedAt,null);assert.equal(p.makingDays,null);assert(p.story.includes('CHẠM')&&p.storyEn.includes('AI'));const [pi]=await db.select().from(productImages).where(eq(productImages.productId,p.id));assert(pi);const [im]=await db.select().from(images).where(eq(images.id,pi.imageId));assert(im&&im.bytes&&im.bytes.length>1000&&!im.secret);}
 for(const j of js){assert(j.demo&&j.workshopId&&j.authorId===null&&j.status==='published');assert(j.title.endsWith(' (minh họa)')&&j.titleEn.endsWith(' (demo)'));assert.equal(j.views,0);assert.equal(j.qualifiedEngagedViews,0);assert.equal(j.featured,false);assert(j.body.startsWith('Bài viết minh họa do CHẠM'));assert(j.bodyEn.startsWith('This illustrative article was written by CHẠM'));}
 // No resurrection of manually removed exact row or overwrite of edited row.
 await db.delete(posts).where(eq(posts.id,js[0].id));await db.update(products).set({summary:'Local edited supplement'}).where(eq(products.id,ps[0].id));
 assert.equal((await seedDemoShopSupplement()).status,'already');assert.equal((await getPosts()).length,4);assert.equal((await db.query.products.findFirst({where:eq(products.id,ps[0].id)}))?.summary,'Local edited supplement');
 // Existing cleanup owns these assets via the flagged demo owner; factual
 // independent editorial and their covers survive.
 const editorial=await db.query.users.findFirst({where:eq(users.email,DEMO_GUIDE_AUTHOR.email)});assert(editorial);
 const ed=await db.select().from(posts).where(eq(posts.authorId,editorial.id)).orderBy(posts.id);assert.equal(ed.length,27);
 const cover=await db.select().from(images).where(inArray(images.id,ed.flatMap(p=>p.coverId?[p.coverId]:[]))).orderBy(images.id);assert.equal(cover.length,21);
 const [admin]=await db.insert(users).values({name:'QA local admin',email:'supplement-admin@example.invalid',passwordHash:'unused',role:'admin'}).returning();
 const preview=await previewDemoCleanup();assert.deepEqual(preview.blockers,{});assert.equal(preview.counts.products,37);
 await executeDemoCleanup(preview.signature,admin.id);
 assert.equal((await getProducts()).length,0);assert.equal((await getPosts()).length,0);assert(await marker());assert.equal((await seedDemoShopSupplement()).status,'already');
 assert.deepEqual(await db.select().from(posts).where(eq(posts.authorId,editorial.id)).orderBy(posts.id),ed);
 assert.deepEqual(await db.select().from(images).where(inArray(images.id,cover.map(i=>i.id))).orderBy(images.id),cover);
 console.log('PASS exact five+five supplement, preview/off/collision/missing-identity defer atomically, adopted unlocked owner preserved, pending seller rows untouched, no fake activity, concurrent marker, no resurrection, cleanup retains 27 editorial/21 covers');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
