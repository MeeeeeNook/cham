/** Disposable local DB: realistic backlog, ties, private guest scope and concurrent status transitions. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { and, eq } from 'drizzle-orm';
import { db, dbUrl, users, workshops, members, products, images, productImages, passports, claimRequests, inquiries, notifications, sessions, guestReplyMail } from '@/db';
import { answerNewInquiry, closeNewInquiry, loadWorkshopInbox, inboxPage, INBOX_PAGE_SIZE } from '@/lib/inquiry-inbox';
import { issueBatch } from '@/lib/passport';
import { sha, token } from '@/lib/util';
async function main(){
 const url=new URL(dbUrl()||'https://invalid.invalid');
 assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.pathname==='/cham_inbox_test','Disposable local DB required');
 const [owner,buyer,preview]=await db.insert(users).values([
  {name:'QA Inbox Owner',email:'inbox-owner@example.invalid',passwordHash:'unused'},
  {name:'QA Inbox Customer',email:'inbox-customer@example.invalid',passwordHash:'unused'},
  {name:'QA Preview Guest',email:'inbox-preview@example.invalid',passwordHash:'unused',guest:true,demo:true},
 ]).returning();
 const [w,other]=await db.insert(workshops).values(['qa-inbox','qa-inbox-other'].map((slug)=>({slug,name:slug,craft:'gom',ownerId:owner.id,address:'fixture',province:'Hà Nội',phone:'0900000000',status:'approved' as const,demo:slug==='qa-inbox'}))).returning();
 await db.insert(members).values([{workshopId:w.id,userId:owner.id,role:'owner'},{workshopId:other.id,userId:owner.id,role:'owner'},{workshopId:w.id,userId:preview.id,role:'staff'},{workshopId:other.id,userId:preview.id,role:'staff'}]);
 const [p]=await db.insert(products).values({workshopId:w.id,slug:'qa-inbox-product',name:'QA Inbox Product',nameEn:'QA Inbox Product',materials:'fixture',craft:'gom',status:'active'}).returning();
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aYxkAAAAASUVORK5CYII=','base64');
 const [im]=await db.insert(images).values({ownerId:owner.id,mime:'image/png',size:png.length,bytes:png}).returning();
 await db.insert(productImages).values({productId:p.id,imageId:im.id,position:0});
 const b=await issueBatch({workshopId:w.id,productId:p.id,quantity:1,madeOn:'2026-12-24',note:'QA fixture',userId:owner.id});
 const [passport]=await db.select().from(passports).where(eq(passports.batchId,b.id));
 const old=new Date(Date.now()-86400000),newer=new Date(Date.now()-60000),latest=new Date();
 const base={workshopId:w.id,productId:p.id,userId:buyer.id,name:'Fixture Customer',contact:'fixture-contact@example.invalid',kind:'question' as const};
 await db.insert(inquiries).values(Array.from({length:105},(_,i)=>({...base,message:'NEW BACKLOG '+String(i+1).padStart(3,'0'),createdAt:newer})));
 await db.insert(inquiries).values(Array.from({length:33},(_,i)=>({...base,message:'OLD COMPLETED '+String(i+1).padStart(2,'0'),reply:i<31?'Old answer':'',shown:i<31,status:i<31?'answered' as const:'closed' as const,answeredAt:i<31?old:null,createdAt:old})));
 await db.insert(inquiries).values([{...base,message:'PREVIEW PRIVATE NEW',contact:'xemthu@cham.test',createdAt:newer},{...base,message:'PREVIEW PRIVATE DONE',contact:'xemthu@cham.test',status:'answered',reply:'Fixture reply',createdAt:old}]);
 const [raceReply,raceClose,visit,uiAnswer,uiClose,guestAnswer]=await db.insert(inquiries).values([
  {...base,message:'QA DIRECT RACE ANSWER',createdAt:latest},
  {...base,message:'QA DIRECT CLOSE',createdAt:latest},
  {...base,message:'QA DIRECT VISIT',kind:'visit',createdAt:latest},
  {...base,message:'QA STALE ANSWER TARGET',createdAt:latest},
  {...base,message:'QA STALE CLOSE TARGET',createdAt:latest},
  {...base,userId:null,message:'QA GUEST OPT-IN',contact:'qa-guest@example.invalid',createdAt:latest},
 ]).returning();
 await db.insert(guestReplyMail).values({inquiryId:guestAnswer.id,lang:'en',addressHash:'fixture-hash',stopHash:'fixture-stop',confirmedAt:latest,expiresAt:new Date(Date.now()+86400000)});
 const [outside]=await db.insert(inquiries).values({...base,workshopId:other.id,message:'OTHER WORKSHOP PRIVATE'}).returning();
 await db.insert(claimRequests).values(Array.from({length:65},(_,i)=>({workshopId:w.id,passportId:passport.id,userId:buyer.id,note:'QA CLAIM '+String(i+1).padStart(2,'0'),status:i<40?'open' as const:'rejected' as const,createdAt:old})));
 const initial=await loadWorkshopInbox(w.id,false,'done','1');
 assert.deepEqual(initial.counts,{new:112,done:34,claims:65,openClaims:40});assert.equal(initial.rows.length,INBOX_PAGE_SIZE);assert(initial.rows.every(q=>q.status!=='new'&&q.createdAt.getTime()===old.getTime()));
 const done2=await loadWorkshopInbox(w.id,false,'done','2');assert.equal(done2.rows.length,4);
 const seen=new Set<string>();for(let i=1;i<=4;i++){const page=await loadWorkshopInbox(w.id,false,'new',String(i));for(const q of page.rows){assert(!seen.has(q.id));seen.add(q.id);assert(q.status==='new'&&q.workshopId===w.id);}}assert.equal(seen.size,112);
 const last=await loadWorkshopInbox(w.id,false,'new','999999');assert.equal(last.paging.page,4);assert.equal(last.rows.length,22);
 const claims=[];for(let i=1;i<=3;i++){const page=await loadWorkshopInbox(w.id,false,'claims',String(i));claims.push(...page.requests);}
 assert.equal(claims.length,65);assert.equal(new Set(claims.map(q=>q.id)).size,65);assert(claims.slice(0,40).every(q=>q.status==='open'));assert(claims.slice(40).every(q=>q.status==='rejected'));
 const g=await loadWorkshopInbox(w.id,true,'new','1');assert.deepEqual(g.counts,{new:1,done:1,claims:0,openClaims:0});assert.equal(g.rows[0].message,'PREVIEW PRIVATE NEW');assert.equal((await loadWorkshopInbox(w.id,true,'claims','1')).requests.length,0);
 assert.equal((await loadWorkshopInbox(other.id,false,'new','1')).rows[0].id,outside.id);
 assert.deepEqual(inboxPage('bogus',112),{page:1,pages:4,offset:0,more:true});
 const answer=(id:string,reply:string,shown=true)=>answerNewInquiry({id,workshopId:w.id,reply,shown,notificationTitle:'QA reply'});
 const settled=await Promise.allSettled([answer(raceReply.id,'First concurrent response'),answer(raceReply.id,'Second concurrent response')]);
 assert.equal(settled.filter(r=>r.status==='fulfilled').length,1);assert.equal(settled.filter(r=>r.status==='rejected').length,1);
 const persisted=await db.query.inquiries.findFirst({where:eq(inquiries.id,raceReply.id)});assert(persisted?.status==='answered');assert.equal((await db.select().from(notifications).where(and(eq(notifications.userId,buyer.id),eq(notifications.body,persisted.reply)))).length,1);
 await assert.rejects(closeNewInquiry(raceReply.id,w.id),/đã được xử lý/);
 await closeNewInquiry(raceClose.id,w.id);await assert.rejects(answer(raceClose.id,'Reopen attempt'),/đã được xử lý/);await assert.rejects(closeNewInquiry(raceClose.id,w.id),/đã được xử lý/);
 const closed=await db.query.inquiries.findFirst({where:eq(inquiries.id,raceClose.id)});assert.equal(closed?.status,'closed');assert.equal(closed?.reply,'');
 const visitResult=await answer(visit.id,'Visit fixture reply',true);assert.equal(visitResult.shown,false);
 await assert.rejects(answer(outside.id,'Unauthorized scope'),/Không tìm thấy/);assert.equal((await db.query.inquiries.findFirst({where:eq(inquiries.id,outside.id)}))?.status,'new');
 const guestResult=await answer(guestAnswer.id,'Guest reply fixture');assert.equal(guestResult.userId,null);const gm=await db.query.guestReplyMail.findFirst({where:eq(guestReplyMail.inquiryId,guestAnswer.id)});assert(gm?.confirmedAt);assert.equal(gm.claimedAt,null);assert.equal((await db.select().from(notifications).where(eq(notifications.body,'Guest reply fixture'))).length,0);
 const final=await loadWorkshopInbox(w.id,false,'done','1');assert.deepEqual(final.counts,{new:108,done:38,claims:65,openClaims:40});
 const session=token(),previewSession=token();await db.insert(sessions).values([{id:sha(session),userId:owner.id,expiresAt:new Date(Date.now()+3600000)},{id:sha(previewSession),userId:preview.id,expiresAt:new Date(Date.now()+3600000)}]);
 const file=process.env.INBOX_FIXTURE;if(file)writeFileSync(file,JSON.stringify({session,previewSession,workshop:w.slug,otherWorkshop:other.slug,answer:uiAnswer.id,close:uiClose.id,customer:buyer.id}),{mode:0o600});
 console.log('PASS SQL status counts and 112 newer/34 older paging, 65 claims, preview privacy and foreign workshop scope; atomic answer race, stale close/answer, one notice, visit privacy, guest opt-in intact.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
