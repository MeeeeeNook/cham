/** Fresh isolated database only. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { db,dbUrl,images,reports,recognitions,users } from '../src/db';
import { insertBuyerReport } from '../src/lib/report-evidence';
const url=new URL(dbUrl()||'http://invalid');assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/cham_report_guard_test');
async function main(){
 const [owner,foreign]=await db.insert(users).values(['report-owner','report-foreign'].map(n=>({name:n,email:n+'@example.invalid',passwordHash:'fixture-only'}))).returning();
 const photo=async(ownerId:string,secret:boolean,reportEvidence:boolean,claimEvidence=false,hasBytes=true)=>(await db.insert(images).values({ownerId,secret,reportEvidence,claimEvidence,mime:'image/jpeg',size:4,bytes:hasBytes?Buffer.from([255,216,255,217]):null}).returning())[0];
 const own=await photo(owner.id,true,true),other=await photo(foreign.id,true,true),pub=await photo(owner.id,false,false),generic=await photo(owner.id,true,false),claim=await photo(owner.id,true,false,true),both=await photo(owner.id,true,true,true),corrupt=await photo(owner.id,false,true),external=await photo(owner.id,true,true,false,false),retained=await photo(owner.id,true,true);
 await db.insert(recognitions).values({userId:owner.id,chosen:'local',guesses:['local'],craft:'gom',imageId:retained.id});
 const send=(imageId:string|null,reporterId:string|null=owner.id)=>insertBuyerReport({reason:'fake',detail:'Synthetic report fixture',code:'',contact:'',imageId,reporterId});
 const count=async()=>(await db.select({n:sql<number>`count(*)::int`}).from(reports))[0].n;
 const before=await count();
 for(const id of [randomUUID(),other.id,pub.id,generic.id,claim.id,both.id,corrupt.id,external.id,retained.id])await assert.rejects(send(id),/Ảnh báo cáo không hợp lệ/);
 await assert.rejects(send(own.id,null),/Ảnh báo cáo không hợp lệ/);assert.equal(await count(),before);
 assert.equal((await db.query.images.findFirst({where:eq(images.id,pub.id)}))?.secret,false);
 await db.execute(sql`create function cham.qa_report_fail() returns trigger language plpgsql as $$ begin raise exception 'qa'; end $$`);
 await db.execute(sql`create trigger qa_report_fail before insert on cham.reports for each row execute function cham.qa_report_fail()`);
 try{await assert.rejects(send(own.id));assert.equal(await count(),before);assert.equal((await db.query.images.findFirst({where:eq(images.id,own.id)}))?.secret,true);}
 finally{await db.execute(sql`drop trigger qa_report_fail on cham.reports`);await db.execute(sql`drop function cham.qa_report_fail()`);}
 const attempts=await Promise.allSettled([send(own.id),send(own.id)]);assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);assert.equal(await count(),before+1);
 const [r]=await db.select().from(reports).where(eq(reports.imageId,own.id));assert.equal(r.reporterId,owner.id);await assert.rejects(send(own.id),/Ảnh báo cáo không hợp lệ/);
 await send(null,null);assert.equal(await count(),before+2);
 console.log('PASS private report only; foreign/public/claim/recognition/reused/corrupt/remote/missing rejected; no writes on failure; concurrent reuse rejects one; anonymous text remains allowed.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
