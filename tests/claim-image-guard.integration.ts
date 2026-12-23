/** Fresh isolated local database only; no provider or public data. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { batches, claimRequests, db, dbUrl, images, members, notifications, passportEvents, passports, productImages, products, recognitions, users, workshops } from '../src/db';
import { decideClaimRequest, mayOpenClaimEvidence, submitClaimRequest } from '../src/lib/claim-workflow';
import { issueBatch } from '../src/lib/passport';
const target=new URL(dbUrl()||'https://invalid.invalid');assert.equal(target.hostname,'127.0.0.1');assert.equal(target.pathname,'/cham_claim_guard_test');assert(!Object.keys(process.env).some(k=>/^CHAM.*_URL/.test(k)&&process.env[k]));
async function main(){
 const [buyer,other,seller,staff,second]=await db.insert(users).values(['buyer','other','seller','staff','second'].map(n=>({name:`QA ${n}`,email:`qa-${n}@example.invalid`,passwordHash:'local'}))).returning();
 const [w1,w2]=await db.insert(workshops).values([{name:'QA first',slug:'qa-first',ownerId:seller.id,craft:'gom',address:'Local fixture',province:'Hà Nội',phone:'',status:'approved'},{name:'QA second',slug:'qa-second',ownerId:second.id,craft:'gom',address:'Local fixture',province:'Hà Nội',phone:'',status:'approved'}]).returning();
 await db.insert(members).values([{workshopId:w1.id,userId:seller.id,role:'owner'},{workshopId:w1.id,userId:staff.id,role:'staff'},{workshopId:w2.id,userId:second.id,role:'owner'}]);
 const [a,b]=await db.insert(products).values([{workshopId:w1.id,name:'QA first product',craft:'gom',status:'active',materials:'Clay'},{workshopId:w2.id,name:'QA second product',craft:'gom',status:'active',materials:'Clay'}]).returning();
 const cover=await db.insert(images).values([{ownerId:seller.id,mime:'image/jpeg',bytes:Buffer.from([255,216,255,217]),size:4},{ownerId:second.id,mime:'image/jpeg',bytes:Buffer.from([255,216,255,217]),size:4}]).returning();
 await db.insert(productImages).values([{productId:a.id,imageId:cover[0].id,position:0},{productId:b.id,imageId:cover[1].id,position:0}]);
 const ba=await issueBatch({workshopId:w1.id,productId:a.id,quantity:8,madeOn:'2026-12-24',note:'Local fixture',userId:seller.id});
 const bb=await issueBatch({workshopId:w2.id,productId:b.id,quantity:1,madeOn:'2026-12-24',note:'Local fixture',userId:second.id});
 const pp=await db.select().from(passports).where(eq(passports.batchId,ba.id)).orderBy(passports.serial);assert.equal(pp.length,8);
 const [foreignPassport]=await db.select().from(passports).where(eq(passports.batchId,bb.id));
 // Avoid the legitimate per-product serial uniqueness constraint when
 // simulating a legacy cross-product row in the disposable fixture.
 await db.update(passports).set({serial:100}).where(eq(passports.id,foreignPassport.id));
 const photo=async(ownerId:string,secret=true,claimEvidence=true)=>{const [r]=await db.insert(images).values({ownerId,secret,claimEvidence,mime:'image/jpeg',bytes:Buffer.from([0xff,0xd8,0xff,0xd9]),size:4}).returning();return r;};
 const claim=async(p:typeof pp[number],imageId:string,userId=buyer.id)=>submitClaimRequest({userId,code:p.code,imageId,note:'A valid local fixture note'});
 const tally=async()=>({claims:(await db.select({n:sql<number>`count(*)::int`}).from(claimRequests))[0].n,notices:(await db.select({n:sql<number>`count(*)::int`}).from(notifications))[0].n});
 const secret=async(id:string)=>(await db.query.images.findFirst({where:eq(images.id,id)}))?.secret;
 const wrong=await photo(other.id,false,false), wrongPrivate=await photo(other.id,true,true), ownPrivate=await photo(buyer.id,true,false), retained=await photo(buyer.id,true,false), oldRecognition=await photo(buyer.id,false,false), ownPublic=await photo(buyer.id,false,false);
 for(const r of [retained,oldRecognition])await db.insert(recognitions).values({userId:buyer.id,chosen:'QA private feedback',guesses:['QA'],craft:'gom',imageId:r.id});
 const before=await tally();
 for(const id of [randomUUID(),wrong.id,wrongPrivate.id,ownPrivate.id,retained.id,oldRecognition.id,ownPublic.id])await assert.rejects(claim(pp[0],id),/Ảnh bằng chứng không hợp lệ/);
 assert.deepEqual(await tally(),before);assert.equal(await secret(wrong.id),false);assert.equal(await secret(oldRecognition.id),false);assert.equal(await secret(ownPublic.id),false);
 await db.update(passports).set({productId:b.id}).where(eq(passports.id,pp[0].id));
 const clean=await photo(buyer.id);await assert.rejects(claim(pp[0],clean.id),/liên kết xưởng/);assert.equal(await secret(clean.id),true);assert.deepEqual(await tally(),before);
 await db.update(passports).set({productId:a.id,batchId:bb.id}).where(eq(passports.id,pp[0].id));await assert.rejects(claim(pp[0],clean.id),/liên kết xưởng/);
 await db.update(passports).set({batchId:ba.id,status:'recalled'}).where(eq(passports.id,pp[0].id));await assert.rejects(claim(pp[0],clean.id),/không nhận yêu cầu/);
 await db.update(passports).set({status:'active'}).where(eq(passports.id,pp[0].id));
 // Force an insert error after locking the photo: it remains private and no claim/notice is left behind.
 await db.execute(sql`create function cham.qa_fail_claim() returns trigger language plpgsql as $$ begin raise exception 'qa failure'; end $$`);
 await db.execute(sql`create trigger qa_fail_claim before insert on cham.claim_requests for each row execute function cham.qa_fail_claim()`);
 try{await assert.rejects(claim(pp[0],clean.id));assert.equal(await secret(clean.id),true);assert.deepEqual(await tally(),before);}finally{await db.execute(sql`drop trigger qa_fail_claim on cham.claim_requests`);await db.execute(sql`drop function cham.qa_fail_claim()`);}
 const id=await claim(pp[0],clean.id);assert.equal(await secret(clean.id),true);assert.deepEqual(await tally(),{claims:before.claims+1,notices:before.notices+2});
 const row=await db.query.claimRequests.findFirst({where:eq(claimRequests.id,id)});assert(row?.imageId===clean.id&&row.userId===buyer.id&&row.workshopId===w1.id);
 assert(await mayOpenClaimEvidence(clean.id,buyer.id,staff.id));assert(!(await mayOpenClaimEvidence(clean.id,buyer.id,second.id)));assert(!(await mayOpenClaimEvidence(clean.id,other.id,staff.id)));
 const duplicate=await photo(buyer.id);await assert.rejects(claim(pp[0],duplicate.id),/đã gửi yêu cầu/);assert.equal(await secret(duplicate.id),true);
 await assert.rejects(claim(pp[1],clean.id),/Ảnh bằng chứng không hợp lệ/);
 // Legacy malformed associations cannot expand a private image's access.
 await db.insert(claimRequests).values([{passportId:pp[1].id,workshopId:w1.id,userId:buyer.id,imageId:wrongPrivate.id,note:'Legacy foreign image'},{passportId:pp[2].id,workshopId:w1.id,userId:buyer.id,imageId:retained.id,note:'Legacy feedback image'},{passportId:foreignPassport.id,workshopId:w1.id,userId:buyer.id,imageId:ownPrivate.id,note:'Legacy cross workshop'}]);
 assert(!(await mayOpenClaimEvidence(wrongPrivate.id,other.id,staff.id)));assert(!(await mayOpenClaimEvidence(retained.id,buyer.id,staff.id)));assert(!(await mayOpenClaimEvidence(ownPrivate.id,buyer.id,staff.id)));
 console.log('PASS missing/foreign/private/feedback IDs and cross-scope passport reject without writes; owned private purpose image and claim atomic; forced rollback and legacy cross-workshop access denied.');
 const decide=(requestId:string,yes=true,actorId=staff.id,workshopId=w1.id)=>decideClaimRequest({requestId,workshopId,actorId,yes,note:yes?'':'QA decline reason'});
 const state=async(p:typeof pp[number],rid:string)=>({p:await db.query.passports.findFirst({where:eq(passports.id,p.id)}),r:await db.query.claimRequests.findFirst({where:eq(claimRequests.id,rid)}),t:await tally()});
 await db.update(passports).set({status:'recalled'}).where(eq(passports.id,pp[0].id));const recalled=await state(pp[0],id);await assert.rejects(decide(id),/đã bị thu hồi/);assert.deepEqual(await state(pp[0],id),recalled);
 await decide(id,false);assert.equal((await state(pp[0],id)).r?.status,'rejected');assert.equal((await state(pp[0],id)).p?.ownerId,null);
 const bad=(await db.select().from(claimRequests).where(eq(claimRequests.imageId,ownPrivate.id)))[0];const badBefore=await state(foreignPassport,bad.id);await assert.rejects(decide(bad.id),/liên kết xưởng/);assert.deepEqual(await state(foreignPassport,bad.id),badBefore);
 const badContent=(await db.select().from(claimRequests).where(eq(claimRequests.imageId,retained.id)))[0];await assert.rejects(decide(badContent.id),/Ảnh bằng chứng không còn hợp lệ/);assert.equal((await state(pp[2],badContent.id)).r?.status,'open');
 const safe=await photo(buyer.id);const valid=await claim(pp[4],safe.id);const validBefore=await state(pp[4],valid);await assert.rejects(decide(valid,true,second.id),/không còn quyền/);await assert.rejects(decide(valid,true,second.id,w2.id),/không tìm thấy yêu cầu/i);assert.deepEqual(await state(pp[4],valid),validBefore);
 await db.update(passports).set({productId:b.id}).where(eq(passports.id,pp[4].id));await assert.rejects(decide(valid),/liên kết xưởng/);await db.update(passports).set({productId:a.id}).where(eq(passports.id,pp[4].id));
 await decide(valid);const result=await state(pp[4],valid);assert.equal(result.p?.ownerId,buyer.id);assert.equal(result.r?.status,'approved');assert.equal((await db.select().from(passportEvents).where(and(eq(passportEvents.passportId,pp[4].id),eq(passportEvents.type,'claimed')))).length,1);
 await assert.rejects(decide(valid),/đã được xử lý/);assert.deepEqual(await state(pp[4],valid),result);
 // Valid legacy owned secret evidence is still viewable and approvable even
 // though it predates the purpose column; the same image cannot open a new request.
 const legacyPhoto=await photo(buyer.id,true,false);await assert.rejects(claim(pp[5],legacyPhoto.id),/Ảnh bằng chứng không hợp lệ/);
 const [legacy]=await db.insert(claimRequests).values({passportId:pp[5].id,workshopId:w1.id,userId:buyer.id,imageId:legacyPhoto.id,note:'Valid legacy evidence'}).returning();
 assert(await mayOpenClaimEvidence(legacyPhoto.id,buyer.id,staff.id));assert(!(await mayOpenClaimEvidence(legacyPhoto.id,buyer.id,second.id)));
 await decide(legacy.id);assert.equal((await state(pp[5],legacy.id)).p?.ownerId,buyer.id);
 console.log('PASS recalled, mismatched and nonmember approval blocked with unchanged records; decline recalled request works; ordinary owned evidence approval and stale retry verified.');
}
main().then(()=>process.exit(0),e=>{console.error('Claim guard fixture failed:',e instanceof Error?e.stack?.split('\n').filter(x=>x.includes('claim-image-guard.integration')).join(' '):'unknown');process.exit(1)});
