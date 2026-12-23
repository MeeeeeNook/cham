/** Disposable seeded local DB. Never execute with real database credentials. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { eq,inArray } from 'drizzle-orm';
import { db,dbUrl,artisans,posts,products,users,workshops,villages,passports } from '@/db';
import sitemap from '@/app/sitemap';
import robots from '@/app/robots';
import { makerHref,published } from '@/lib/shop';
import { articleIndexable,indexingMetadata,REVIEWED_EDITORIAL_SLUGS,workshopIndexable } from '@/lib/demo-seo';
import { DEMO_GUIDE_AUTHOR } from '@/lib/demo-guides';
async function main(){
 const url=new URL(dbUrl()||'http://invalid');
 assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/cham_demo_seo_test');assert(!process.env.CHAM_DATABASE_URL);
 const base=new URL(process.env.SITE_URL||'http://invalid');assert.equal(base.hostname,'127.0.0.1');
 const [owner,demoOwner,guest]=await db.insert(users).values([
  {name:'SEO ordinary local owner',email:'seo-owner@example.invalid',passwordHash:'unused'},
  {name:'SEO demo local owner',email:'seo-demo@example.invalid',passwordHash:'unused',demo:true},
  {name:'SEO local guest',email:'seo-guest@example.invalid',passwordHash:'unused',guest:true},
 ]).returning();
 const addShop=async(slug:string,demo:boolean,status:'approved'|'pending',ownerId:string)=>(await db.insert(workshops).values({slug,name:'SEO '+slug,ownerId,craft:'gom',address:'fixture only',province:'Hà Nội',phone:'',demo,status}).returning())[0];
 const real=await addShop('seo-real-shop',false,'approved',owner.id),demo=await addShop('seo-demo-shop',true,'approved',demoOwner.id),pending=await addShop('seo-pending-shop',false,'pending',owner.id);
 const addProduct=async(w:typeof real,slug:string,status:'active'|'pending')=>(await db.insert(products).values({workshopId:w.id,slug,name:'SEO '+slug,craft:'gom',status}).returning())[0];
 const rp=await addProduct(real,'seo-real-product','active'),dp=await addProduct(demo,'seo-demo-product','active');await addProduct(pending,'seo-unapproved-product','active');await addProduct(real,'seo-pending-product','pending');
 const [ra,da,pa]=await db.insert(artisans).values([{workshopId:real.id,name:'SEO Real artisan'},{workshopId:demo.id,name:'SEO Demo artisan'},{workshopId:pending.id,name:'SEO Pending artisan'}]).returning();
 const [editorial]=await db.select().from(users).where(eq(users.email,DEMO_GUIDE_AUTHOR.email));assert(editorial);
 const canonical=await db.select().from(posts).where(inArray(posts.slug,[...REVIEWED_EDITORIAL_SLUGS]));assert.equal(canonical.length,27);
 assert(canonical.every(p=>p.authorId===editorial.id&&p.workshopId===null));
 const addPost=async(slug:string,fields:Partial<typeof posts.$inferInsert>)=>(await db.insert(posts).values({slug,kind:'community',title:'SEO ordinary title says demo minh họa',titleEn:'SEO fixture demo word',body:'Local fixture educational body only',bodyEn:'Local fixture',status:'published',publishedAt:new Date(),...fields}).returning())[0];
 const ord=await addPost('seo-ordinary-post',{authorId:owner.id}),plain=await addPost('seo-legacy-factual',{authorId:null});
 const shopPost=await addPost('seo-real-shop-article',{authorId:owner.id,workshopId:real.id});
 const flagged=await addPost('seo-flagged-post',{authorId:owner.id,demo:true});
 const demoAuthor=await addPost('seo-demo-author-post',{authorId:demoOwner.id,demo:false});
 const guestAuthor=await addPost('seo-guest-author-post',{authorId:guest.id,demo:false});
 const shopDemo=await addPost('seo-demo-shop-article',{authorId:owner.id,workshopId:demo.id,demo:false});
 const unknownEditorial=await addPost('seo-unreviewed-editorial',{authorId:editorial.id,demo:true});
 await addPost('seo-draft-post',{authorId:owner.id,status:'draft'});
 await addPost('seo-hidden-post',{authorId:owner.id,status:'hidden'});
 await addPost('seo-pending-shop-article',{authorId:owner.id,workshopId:pending.id});
 const paths=async()=>new Set((await sitemap()).map(x=>new URL(x.url).pathname));
 async function parity(){
  const m=await paths();
  const visible=await db.query.posts.findMany({where:published,with:{author:true,workshop:true}});
  for(const p of visible){
   const eligible=articleIndexable(p);
   assert.equal(m.has('/bai/'+p.slug),eligible,p.slug);
   assert.deepEqual(indexingMetadata(eligible),eligible?{}:{robots:{index:false,follow:true}});
  }
  return m;
 }
 let m=await parity();
 for(const slug of REVIEWED_EDITORIAL_SLUGS)assert(m.has('/bai/'+slug),slug);
 for(const p of [ord,plain,shopPost])assert(m.has('/bai/'+p.slug));
 for(const p of [flagged,demoAuthor,guestAuthor,shopDemo,unknownEditorial])assert(!m.has('/bai/'+p.slug));
 for(const p of ['seo-draft-post','seo-hidden-post','seo-pending-shop-article'])assert(!m.has('/bai/'+p));
 for(const route of ['/nha-ban/'+real.slug,'/san-pham/'+rp.slug,makerHref(ra),'/lang-nghe/bat-trang'])assert(m.has(route),route);
 for(const route of ['/tem-mau','/nha-ban/'+demo.slug,'/nha-ban/'+pending.slug,'/san-pham/'+dp.slug,'/san-pham/seo-unapproved-product','/san-pham/seo-pending-product',makerHref(da),makerHref(pa)])assert(!m.has(route),route);
 const allProducts=await db.query.products.findMany({with:{workshop:true}});for(const p of allProducts)assert.equal(m.has('/san-pham/'+(p.slug??p.id)),p.status==='active'&&p.workshop.status==='approved'&&workshopIndexable(p.workshop));
 const allShops=await db.select().from(workshops);for(const w of allShops)assert.equal(m.has('/nha-ban/'+w.slug),w.status==='approved'&&workshopIndexable(w));
 const allArtisans=await db.query.artisans.findMany({with:{workshop:true}});for(const a of allArtisans)assert.equal(m.has(makerHref(a)),a.workshop.status==='approved'&&workshopIndexable(a.workshop));
 const old=canonical[0];
 await db.update(posts).set({title:'True editorial revision',body:'Updated editorial body'}).where(eq(posts.id,old.id));m=await parity();assert(m.has('/bai/'+old.slug));
 await db.update(posts).set({title:old.title,body:old.body}).where(eq(posts.id,old.id));
 // Same slug on a non-demo independent ordinary author should still index.
 await db.update(posts).set({authorId:owner.id,demo:false}).where(eq(posts.id,old.id));m=await parity();assert(m.has('/bai/'+old.slug));
 // Explicitly flagged ordinary author cannot spoof the canonical exemption.
 await db.update(posts).set({demo:true}).where(eq(posts.id,old.id));m=await parity();assert(!m.has('/bai/'+old.slug));
 await db.update(posts).set({authorId:editorial.id,demo:old.demo}).where(eq(posts.id,old.id));
 await db.update(users).set({locked:false}).where(eq(users.id,editorial.id));m=await parity();for(const slug of REVIEWED_EDITORIAL_SLUGS)assert(!m.has('/bai/'+slug),slug);
 await db.update(users).set({locked:true}).where(eq(users.id,editorial.id));
 // Real-time demo classification, not cache or old title guesses.
 await db.update(workshops).set({demo:true}).where(eq(workshops.id,real.id));m=await parity();assert(!m.has('/nha-ban/'+real.slug));assert(!m.has('/san-pham/'+rp.slug));assert(!m.has(makerHref(ra)));assert(!m.has('/bai/'+shopPost.slug));
 await db.update(workshops).set({demo:false}).where(eq(workshops.id,real.id));m=await parity();assert(m.has('/san-pham/'+rp.slug));
 const r=await robots();assert(!JSON.stringify(r.rules).includes('tem-mau'));assert(!JSON.stringify(r.rules).includes('san-pham'));assert(JSON.stringify(r.rules).includes('/p/'));
 const demoPassport=(await db.select({code:passports.code}).from(passports).limit(1))[0];assert(demoPassport);
 const f=process.env.DEMO_SEO_FIXTURE;if(f)writeFileSync(f,JSON.stringify({allowed:['/nha-ban/'+real.slug,'/san-pham/'+rp.slug,makerHref(ra),'/bai/'+ord.slug,'/bai/'+plain.slug,'/bai/'+shopPost.slug,...REVIEWED_EDITORIAL_SLUGS.map(s=>'/bai/'+s)],noindex:['/nha-ban/'+demo.slug,'/san-pham/'+dp.slug,makerHref(da),'/bai/'+flagged.slug,'/bai/'+demoAuthor.slug,'/bai/'+guestAuthor.slug,'/bai/'+shopDemo.slug,'/bai/'+unknownEditorial.slug,'/tem-mau'],alias:'/co-so/'+demo.slug,passport:'/p/'+demoPassport.code}),{mode:0o600});
 console.log('PASS seeded complete sitemap/pure metadata parity and all 27 reviewed editorial, ordinary title not classified, exact identity fails closed, owner edits and real-time flag changes, demo product/shop/artisan excluded, existing passport robots preserved.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
