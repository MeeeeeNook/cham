import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { and, eq } from 'drizzle-orm';
import { artisans, db, guestReplyMail, images, inquiries, members, productImages, products, settings, users, villages, workshops } from '@/db';
import { SHOPS, type DShop, type DProduct } from './demo-data';
import { allowDemoAddition } from './demo-seed-policy';
import { slugify } from './util';

export const PRODUCT_SAFETY_MARKER='demo_product_safety_20261224_v1';
type Change={before:unknown;after:unknown};
type Row={i:number;j:number;workshop:string;workshopSlug:string;productSlug:string;beforeCanonical:DProduct;changes:Record<string,Change>};
type QA={i:number;j:number;workshop:string;productSlug:string;beforeCanonical:DShop['qa'][number];replyAfter:string};
type Manifest={base:string;rows:Row[];qas:QA[];allOriginalCanonicalShops:DShop[]};
const same=isDeepStrictEqual;
const fields=['name','summary','story','origin','pattern','source','materials','technique','dimensions','usage','care'] as const;
const pairs=(p:DProduct)=>Object.fromEntries(fields.flatMap(k=>[[k,p[k]?.[0]??''],[k+'En',p[k]?.[1]??'']]));
const day=864e5;
export async function readProductSafetyManifest(){
  const m=JSON.parse(await readFile(join(process.cwd(),'docs','demo-product-safety-corrections.json'),'utf8')) as Manifest;
  if(m.base!=='db299a93468c6f19ac906aeeabd7aaec8a74f730'||m.rows.length!==17||m.qas.length!==9||m.allOriginalCanonicalShops.length!==5||new Set(m.rows.map(r=>r.productSlug)).size!==17)throw new Error('Invalid product safety manifest.');
  for(const r of m.rows){
    const old=m.allOriginalCanonicalShops[r.i]?.products[r.j],current=SHOPS[r.i]?.products[r.j];
    if(!old||!current||!same(old,r.beforeCanonical)||slugify(old.name[0])!==r.productSlug||slugify(SHOPS[r.i].name)!==r.workshopSlug)throw new Error('Unmatched product safety entry.');
    for(const [k,ch] of Object.entries(r.changes)){
      if(!['story','origin','pattern','usage','care','ocop'].includes(k)||!same(old[k as keyof DProduct]??null,ch.before)||!same(current[k as keyof DProduct]??null,ch.after))throw new Error('Unmatched product safety field.');
    }
  }
  for(const r of m.qas){const old=m.allOriginalCanonicalShops[r.i]?.qa[r.j],current=SHOPS[r.i]?.qa[r.j];if(!old||!current||!same(old,r.beforeCanonical)||!same(current,[old[0],old[1],r.replyAfter,old[3]])||slugify(SHOPS[r.i].products[old[0]].name[0])!==r.productSlug)throw new Error('Unmatched product safety answer.');}
  return m;
}

/** Repair only intact original demo fixtures. Marker and updates commit together.
 * Never insert/restore deleted records, touch real data, or rewrite signed snapshots. */
export async function repairDemoProductSafety(){
  const result={updated:[] as string[],answers:[] as string[],skipped:[] as string[],disabled:false};
  if(!allowDemoAddition(process.env,'SEED_DEMO_PRODUCT_SAFETY'))return {...result,disabled:true};
  const m=await readProductSafetyManifest();
  const filenames=new Set(m.rows.flatMap(r=>[...r.beforeCanonical.pics,...r.beforeCanonical.steps.flatMap(s=>s[2]?[s[2]]:[])]));
  const files=new Map(await Promise.all([...filenames].map(async n=>[n,await readFile(join(process.cwd(),'public','mau',n))] as const)));
  return db.transaction(async tx=>{
    const [base]=await tx.select({key:settings.key}).from(settings).where(eq(settings.key,'demo_4')).for('share');
    if(!base)return result;
    const [owner]=await tx.select().from(users).where(eq(users.email,'coso@cham.test')).for('share');
    if(!owner||!owner.demo||owner.role!=='user'||owner.guest||owner.name!=='Nguyễn Thị Hiền')return result;
    const [mark]=await tx.insert(settings).values({key:PRODUCT_SAFETY_MARKER,value:new Date().toISOString()}).onConflictDoNothing().returning();
    if(!mark)return result;
    const verified=new Map<string,{id:string;shopId:string;day0:number}>();
    const imageOK=async(id:string|undefined,n:string)=>{
      if(!id)return false;const [im]=await tx.select().from(images).where(eq(images.id,id)).for('share');const expect=files.get(n)!;
      return !!im&&im.ownerId===owner.id&&!im.secret&&im.mime==='image/jpeg'&&im.size===expect.length&&(!im.bytes||im.bytes.equals(expect));
    };
    for(const r of m.rows){
      const o=m.allOriginalCanonicalShops[r.i],p0=r.beforeCanonical,skip=()=>result.skipped.push(r.productSlug);
      const [w]=await tx.select().from(workshops).where(eq(workshops.slug,r.workshopSlug)).for('share');
      const [v]=await tx.select().from(villages).where(eq(villages.slug,o.village)).for('share');
      if(!w||!v||!w.demo||w.ownerId!==owner.id||w.status!=='approved'||w.pending!==null||w.reviewNote!==null||w.name!==o.name||w.villageId!==v.id||w.craft!==o.craft||w.address!==o.address||w.phone!=='0900000000'||w.founded!==o.founded||w.tagline!==o.tagline[0]||w.taglineEn!==o.tagline[1]||w.about!==o.about[0]||w.aboutEn!==o.about[1]||w.heritage!==o.heritage[0]||w.heritageEn!==o.heritage[1]||w.hours!==o.hours[0]||w.hoursEn!==o.hours[1]||w.visitNote!==o.visit[0]||w.visitNoteEn!==o.visit[1]||!w.visits||w.website!==''||w.facebook!==''||!same(w.timeline,o.timeline.map(([year,vi,en])=>({year,vi,en})))){skip();continue;}
      const [member]=await tx.select().from(members).where(and(eq(members.workshopId,w.id),eq(members.userId,owner.id))).for('share');
      if(member?.role!=='owner'){skip();continue;}
      const [p]=await tx.select().from(products).where(eq(products.slug,r.productSlug)).for('update');
      const day0=w.createdAt.getTime()+(60-r.i)*day;
      const index=m.allOriginalCanonicalShops.slice(0,r.i).reduce((n,s)=>n+s.products.length,0)+r.j;
      if(!p||p.workshopId!==w.id||p.artisanId===null||p.status!==(p0.pending?'pending':'active')||p.createdAt.getTime()!==day0-(50-index)*day||
        (p.publishedAt?.getTime()??null)!==(p0.pending?null:p.createdAt.getTime())||!p.submittedAt||p.submittedAt.getTime()<day0||p.submittedAt.getTime()>day0+10*60e3||
        p.updatedAt.getTime()<p.submittedAt.getTime()||p.updatedAt.getTime()-p.submittedAt.getTime()>5000||p.reviewNote!==null||p.forSale||p.price!==null||p.stock!==0||
        p.craft!==p0.craft||p.weight!==p0.weight||p.makingDays!==p0.days||p.ocop!==(p0.ocop??null)||Object.entries(pairs(p0)).some(([k,val])=>p[k as keyof typeof p]!==val)){skip();continue;}
      const [a]=await tx.select().from(artisans).where(eq(artisans.id,p.artisanId)).for('share');
      const a0=o.artisans[p0.by??r.j%o.artisans.length];
      if(!a||a.workshopId!==w.id||a.name!==a0.name||a.birthYear!==a0.birthYear||a.title!==a0.title[0]||a.titleEn!==a0.title[1]||a.bio!==a0.bio[0]||a.bioEn!==a0.bio[1]||a.imageId!==null){skip();continue;}
      const pic=await tx.select().from(productImages).where(eq(productImages.productId,p.id)).orderBy(productImages.position).for('share');
      if(pic.length!==p0.pics.length||!(await Promise.all(pic.map((x,i)=>x.position===i&&imageOK(x.imageId,p0.pics[i])))).every(Boolean)||p.steps.length!==p0.steps.length||!same(p.stepsEn,p0.steps.map(([t,x])=>({title:t[1],detail:x[1]})))){skip();continue;}
      if(!(await Promise.all(p.steps.map(async(s,i)=>s.title===p0.steps[i][0][0]&&s.detail===p0.steps[i][1][0]&&(p0.steps[i][2]?imageOK(s.image,p0.steps[i][2]!):!s.image)))).every(Boolean)){skip();continue;}
      const patch:Record<string,unknown>={};
      for(const [key,c] of Object.entries(r.changes)){if(key==='ocop')patch.ocop=null;else {const a=c.after as [string,string];patch[key]=a[0];patch[key+'En']=a[1];}}
      await tx.update(products).set(patch).where(eq(products.id,p.id));
      verified.set(r.productSlug,{id:p.id,shopId:w.id,day0});result.updated.push(r.productSlug);
    }
    for(const r of m.qas){
      const p=verified.get(r.productSlug);if(!p)continue;
      const [,message,reply,name]=r.beforeCanonical;
      const q=await tx.select().from(inquiries).where(and(eq(inquiries.workshopId,p.shopId),eq(inquiries.productId,p.id),eq(inquiries.message,message),eq(inquiries.name,name))).for('update');
      // Only one exact original synthetic inquiry, including its original date relation.
      if(q.length!==1)continue;const x=q[0];
      if(x.userId!==null||x.kind!=='question'||x.contact!==''||x.visitOn!==null||x.people!==null||x.reply!==reply||!x.shown||x.status!=='answered'||x.createdAt.getTime()!==p.day0-(9-r.j)*day||x.answeredAt?.getTime()!==p.day0-(8-r.j)*day)continue;
      if((await tx.select({id:guestReplyMail.inquiryId}).from(guestReplyMail).where(eq(guestReplyMail.inquiryId,x.id)).limit(1)).length)continue;
      await tx.update(inquiries).set({reply:r.replyAfter}).where(eq(inquiries.id,x.id));result.answers.push(r.productSlug);
    }
    return result;
  });
}
