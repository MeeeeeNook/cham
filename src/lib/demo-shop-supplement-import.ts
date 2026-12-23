import 'server-only';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { eq,inArray,or,sql } from 'drizzle-orm';
import { db, images, members, posts, productImages, products, settings, users, villages, workshops } from '@/db';
import { allowShopSupplement, parseShopSupplement, SHOP_SUPPLEMENT_RELEASE, SUPPLEMENT_SHOPS } from './demo-shop-supplement';
class Defer extends Error {}
const defer=(reason:string):never=>{throw new Defer(reason)};
const root=()=>join(process.cwd(),'docs','demo-shop-supplement');
const publicImages=()=>join(process.cwd(),'public','mau','demo-shop-supplement');
const readJson=async(name:string)=>JSON.parse(await readFile(join(root(),name),'utf8'));
const unlabel=(v:string)=>v.replace(/\s*\((?:minh họa|demo)\)\s*$/iu,'');
/** Bounded checked-in content only. No HTTP action, external storage, or user input. */
export async function seedDemoShopSupplement(){
 if(!allowShopSupplement(process.env))return {status:'disabled',products:0,posts:0};
 if((await db.select({key:settings.key}).from(settings).where(eq(settings.key,SHOP_SUPPLEMENT_RELEASE))).length)return {status:'already',products:0,posts:0};
 const manifest=parseShopSupplement(await readJson('products.json'),await readJson('journals.json'),await readJson('images.json'));
 const bytes=await Promise.all(manifest.photos.map(async f=>{
  const b=await readFile(join(publicImages(),f.filename));
  if(b.length!==f.bytes||createHash('sha256').update(b).digest('hex')!==f.sha256||b[0]!==255||b[1]!==216||b.at(-2)!==255||b.at(-1)!==217)throw Error('Invalid reviewed demo image: '+f.filename);
  return b;
 }));
 try{return await db.transaction(async tx=>{
  // Same relative table order as safe cleanup. Lock only while verifying and
  // inserting bounded rows; no network or media conversion inside.
  await tx.execute(sql`LOCK TABLE cham.users,cham.workshops,cham.products,cham.posts,cham.images,cham.workshop_members,cham.villages IN SHARE ROW EXCLUSIVE MODE`);
  const [mark]=await tx.insert(settings).values({key:SHOP_SUPPLEMENT_RELEASE,value:new Date().toISOString()}).onConflictDoNothing().returning();
  if(!mark)return {status:'already',products:0,posts:0};
  const prerequisites=await tx.select({key:settings.key}).from(settings).where(inArray(settings.key,['demo_4','demo_expansion_v1']));
  if(prerequisites.length!==2)defer('missing verified release markers');
  const shops=await tx.select({w:workshops,u:users,village:villages.slug}).from(workshops).innerJoin(users,eq(users.id,workshops.ownerId)).innerJoin(villages,eq(villages.id,workshops.villageId)).where(inArray(workshops.slug,SUPPLEMENT_SHOPS.map(s=>s.shopSlug)));
  if(shops.length!==5)defer('missing target shop');
  const allMembers=await tx.select().from(members).where(inArray(members.workshopId,shops.map(r=>r.w.id)));
  const target=SUPPLEMENT_SHOPS.map(s=>{
   const r=shops.find(x=>x.w.slug===s.shopSlug);
   if(!r||r.w.name!==s.shopName||!r.w.demo||r.w.status!=='approved'||r.w.craft!==s.craft||r.village!==s.village||r.w.province!==s.province||!r.u.demo||r.u.guest||r.u.role!=='user'||r.u.email!==s.ownerEmail||!s.ownerNames.includes(r.u.name)||!allMembers.some(m=>m.userId===r.u.id&&m.workshopId===r.w.id&&m.role==='owner'))return defer('target identity/scope changed');
   return r;
  });
  // Journals link to exact two original active products from the reviewed
  // source. If removed, moved or edited in relevant fields, defer all.
  const originals=await tx.select().from(products).where(inArray(products.slug,manifest.journals.flatMap(j=>j.productSlugs)));
  if(originals.length!==10)defer('missing journal-linked product');
  for(const [i,s] of SUPPLEMENT_SHOPS.entries())for(const [j,expected] of s.products.entries()){
   const old=originals.find(p=>p.slug===s.shopSlug+'-'+(j+1));
   if(!old||old.workshopId!==target[i].w.id||old.status!=='active'||old.craft!==s.craft||old.name!==expected.name[0]+' (minh họa)'||old.nameEn!==expected.name[1]+' (demo)'||old.materials!==expected.materials[0]||old.materialsEn!==expected.materials[1]||old.dimensions!==expected.dimensions[0]||old.dimensionsEn!==expected.dimensions[1])defer('linked product no longer matches reviewed facts');
  }
  const titles=manifest.journals.flatMap(j=>[j.titleVi,j.titleEn,j.titleVi+' (minh họa)',j.titleEn+' (demo)']);
  const names=manifest.products.flatMap(p=>[...p.name,...p.name.map(unlabel)]);
  const pc=await tx.select({id:products.id}).from(products).where(or(inArray(products.slug,manifest.products.map(p=>p.productSlug)),inArray(products.name,names),inArray(products.nameEn,names))).limit(1);
  const jc=await tx.select({id:posts.id}).from(posts).where(or(inArray(posts.slug,manifest.journals.map(p=>p.slug)),inArray(posts.title,titles),inArray(posts.titleEn,titles))).limit(1);
  if(pc.length||jc.length)defer('existing product/post collision, preserving it');
  const now=new Date();
  for(const [i,p] of manifest.products.entries()){
   const r=target[i], photo=manifest.photos[i], data=bytes[i];
   const [img]=await tx.insert(images).values({ownerId:r.u.id,mime:'image/jpeg',bytes:data,size:data.length}).returning({id:images.id});
   const [entry]=await tx.insert(products).values({workshopId:r.w.id,artisanId:null,slug:p.productSlug,craft:p.craft,name:p.name[0],nameEn:p.name[1],
    summary:'Mẫu thiết kế minh họa. '+p.summary[0],summaryEn:'Illustrative design concept. '+p.summary[1],
    story:'Mẫu do CHẠM biên soạn cho xưởng hư cấu; chưa chế tác hiện vật. '+photo.disclosureVi+'\n\n'+p.story[0],
    storyEn:'A CHẠM design for a fictional workshop; no actual object has been made. '+photo.disclosureEn+'\n\n'+p.story[1],
    pattern:p.pattern[0],patternEn:p.pattern[1],materials:p.materials[0],materialsEn:p.materials[1],dimensions:p.dimensions[0],dimensionsEn:p.dimensions[1],
    weight:p.weight,makingDays:null,origin:p.origin[0],originEn:p.origin[1],source:p.source[0],sourceEn:p.source[1],usage:p.usage[0],usageEn:p.usage[1],care:p.care[0],careEn:p.care[1],
    technique:'Quy trình dự kiến, chưa sản xuất',techniqueEn:'Proposed process, not manufactured',steps:p.steps.map(([title,detail])=>({title:title[0],detail:detail[0]})),stepsEn:p.steps.map(([title,detail])=>({title:title[1],detail:detail[1]})),
    ocop:null,price:null,stock:0,forSale:false,status:'active',submittedAt:null,publishedAt:now}).returning({id:products.id});
   await tx.insert(productImages).values({productId:entry.id,imageId:img.id,position:0});
   const j=manifest.journals[i];
   await tx.insert(posts).values({workshopId:r.w.id,villageId:r.w.villageId,authorId:null,slug:j.slug,kind:j.kind,craft:j.craft,demo:true,
    title:j.titleVi+' (minh họa)',titleEn:j.titleEn+' (demo)',excerpt:'Bài minh họa do CHẠM biên soạn. '+j.excerptVi,excerptEn:'Illustrative article written by CHẠM. '+j.excerptEn,
    body:j.bodyVi,bodyEn:j.bodyEn,tags:j.tags,status:'published',publishedAt:now,featured:false,views:0,qualifiedEngagedViews:0,coverId:null});
  }
  return {status:'inserted',products:5,posts:5};
 });}catch(e){if(e instanceof Defer)return {status:'deferred',reason:e.message,products:0,posts:0};throw e;}
}
