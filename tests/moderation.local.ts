/** Exact direct and browser fixtures; only a disposable loopback database. */
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { db, dbUrl, users, sessions, members, workshops, products, productImages, images, posts } from '@/db';
import { moderateWorkshop,moderateProduct,moderatePost } from '@/lib/moderation-workflow';
import { workshopSeen,productSeen,postSeen } from '@/lib/review-snapshot';
import { sha } from '@/lib/util';
const url=new URL(dbUrl()||'https://invalid.invalid');assert(url.hostname==='127.0.0.1'&&url.port==='5489'&&url.pathname==='/cham_moderation_test');assert(!process.env.CHAM_DATABASE_URL);
const stale=/Hồ sơ vừa thay đổi/;
async function main(){
  const [owner,admin]=await db.insert(users).values([{name:'QA seller',email:'moderation-seller@example.invalid',passwordHash:'unused'},{name:'QA admin',email:'moderation-admin@example.invalid',passwordHash:'unused',role:'admin'}]).returning();
  await db.insert(sessions).values({id:sha('moderation-local-browser-fixture'),userId:admin.id,expiresAt:new Date(Date.now()+3600000)});
  const make=async(suffix:string)=>{
    const [w]=await db.insert(workshops).values({name:'QA original '+suffix,slug:'qa-review-'+suffix,ownerId:owner.id,craft:'gom',province:'Hà Nội',phone:'0901234567',address:'QA only',status:'approved',pending:{name:'QA edit A '+suffix}}).returning();
    await db.insert(members).values({workshopId:w.id,userId:owner.id,role:'owner'});
    const [p]=await db.insert(products).values({name:'QA product A '+suffix,slug:'qa-review-product-'+suffix,craft:'gom',workshopId:w.id,status:'pending'}).returning();
    const [a]=await db.insert(posts).values({title:'QA article A '+suffix,slug:'qa-review-post-'+suffix,kind:'community',authorId:owner.id,status:'pending',body:'QA only article content A'}).returning();
    return {w,p,a};
  };
  const {w,p,a}=await make('direct');
  const getW=()=>db.select().from(workshops).where(eq(workshops.id,w.id)).then(x=>x[0]);
  const getP=()=>db.select().from(products).where(eq(products.id,p.id)).then(x=>x[0]);
  const getA=()=>db.select().from(posts).where(eq(posts.id,a.id)).then(x=>x[0]);
  const sw=workshopSeen(w);
  // Concurrent seller replaces A with B while the review tries to acquire the lock.
  let entered!:()=>void, release!:()=>void;
  const ready=new Promise<void>(r=>entered=r), unblock=new Promise<void>(r=>release=r);
  const seller=db.transaction(async tx=>{await tx.update(workshops).set({pending:{name:'QA edit B direct'}}).where(eq(workshops.id,w.id));entered();await unblock;});
  await ready;
  const attempted=assert.rejects(moderateWorkshop(w.id,'sua-ok',sw,''),stale);release();await seller;await attempted;
  assert.equal((await getW()).name,w.name);assert.deepEqual((await getW()).pending,{name:'QA edit B direct'});
  await assert.rejects(moderateWorkshop(w.id,'sua-khong',sw,'QA no'),stale);
  const freshW=workshopSeen(await getW());
  const results=await Promise.allSettled([moderateWorkshop(w.id,'sua-ok',freshW,''),moderateWorkshop(w.id,'sua-ok',freshW,'')]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal((await getW()).name,'QA edit B direct');assert.equal((await getW()).pending,null);
  await db.update(workshops).set({pending:{name:'QA edit C direct'}}).where(eq(workshops.id,w.id));
  await moderateWorkshop(w.id,'sua-khong',workshopSeen(await getW()),'QA reject');
  assert.equal((await getW()).name,'QA edit B direct');assert.equal((await getW()).pending,null);
  // Initial profile approval and reject exact snapshot.
  await db.update(workshops).set({status:'pending'}).where(eq(workshops.id,w.id));
  const pending=workshopSeen(await getW());
  await db.update(workshops).set({about:'New profile text'}).where(eq(workshops.id,w.id));
  await assert.rejects(moderateWorkshop(w.id,'approved',pending,''),stale);
  await moderateWorkshop(w.id,'rejected',workshopSeen(await getW()),'QA revise');
  await moderateWorkshop(w.id,'approved',workshopSeen(await getW()),'');
  assert.equal((await getW()).status,'approved');
  // Product content change at the same timestamp still invalidates digest.
  const sp=productSeen(p,[]);
  await db.update(products).set({name:'QA product B direct'}).where(eq(products.id,p.id));
  await assert.rejects(moderateProduct(p.id,'publish',sp,''),stale);
  await assert.rejects(moderateProduct(p.id,'back',sp,'QA revise'),stale);
  const gallerySeen=productSeen(await getP(),[]);
  const [im]=await db.insert(images).values({ownerId:owner.id,mime:'image/jpeg',size:1,bytes:Buffer.from([0])}).returning();
  await db.insert(productImages).values({productId:p.id,imageId:im.id,position:0});
  await assert.rejects(moderateProduct(p.id,'publish',gallerySeen,''),stale);
  const gallery=await db.select().from(productImages).where(eq(productImages.productId,p.id));
  await moderateProduct(p.id,'back',productSeen(await getP(),gallery),'QA return');
  assert.equal((await getP()).status,'rejected');
  await assert.rejects(moderateProduct(p.id,'publish',productSeen(await getP(),gallery),''),stale);
  await db.update(products).set({status:'pending'}).where(eq(products.id,p.id));
  const sp2=productSeen(await getP(),gallery);
  await db.update(workshops).set({status:'suspended'}).where(eq(workshops.id,w.id));
  await assert.rejects(moderateProduct(p.id,'publish',sp2,''),/Xưởng này chưa được duyệt/);
  await db.update(workshops).set({status:'approved'}).where(eq(workshops.id,w.id));
  await moderateProduct(p.id,'publish',sp2,'');assert.equal((await getP()).status,'active');
  await assert.rejects(moderateProduct(p.id,'publish',sp2,''),stale);
  await moderateProduct(p.id,'down',productSeen(await getP(),gallery),'QA take down');assert.equal((await getP()).status,'rejected');
  // Post view counts must not invalidate a snapshot, but body/status do.
  const sa=postSeen(a);
  await db.update(posts).set({body:'QA changed B',views:4}).where(eq(posts.id,a.id));
  await assert.rejects(moderatePost(a.id,'publish',sa,''),stale);
  await assert.rejects(moderatePost(a.id,'back',sa,'QA revise'),stale);
  const sa2=postSeen(await getA());await db.update(posts).set({views:5}).where(eq(posts.id,a.id));
  await moderatePost(a.id,'publish',sa2,'');assert.equal((await getA()).status,'published');
  const showSeen=postSeen(await getA());
  await moderatePost(a.id,'hide',showSeen,'QA hide');assert.equal((await getA()).status,'hidden');
  await assert.rejects(moderatePost(a.id,'hide',showSeen,''),stale);
  await moderatePost(a.id,'show',postSeen(await getA()),'');assert.equal((await getA()).status,'published');
  await moderatePost(a.id,'feature',postSeen(await getA()),'');assert.equal((await getA()).featured,true);
  await assert.rejects(moderatePost(a.id,'publish',postSeen(await getA()),''),stale);
  await make('browser');console.log('PASS workshop A/B concurrency and stale reject, exact single moderation, initial status, product gallery and same timestamp changes, workshop eligibility, product/post status and repeat guards; local browser fixture ready');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
