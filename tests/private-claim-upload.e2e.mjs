/** Local-only actual lost-code form. Seed demo BEFORE configuring the local media mock. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Client } from 'pg';
import { chromium } from '@playwright/test';
const dsn=new URL(process.env.DATABASE_URL||'http://invalid'),base=new URL(process.env.BASE||'http://127.0.0.1:3151');
assert.equal(dsn.hostname,'127.0.0.1');assert.equal(dsn.pathname,'/cham_claim_upload_test');assert.equal(base.hostname,'127.0.0.1');assert(!Object.keys(process.env).some(k=>/^CHAM.*_URL/.test(k)&&process.env[k]));
const port=Number(process.env.CLAIM_MEDIA_MOCK_PORT||3216);assert(port>=3200&&port<=3299);
assert.equal(process.env.MEDIA_URL,`http://127.0.0.1:${port}`);assert.equal(process.env.MEDIA_SECRET,'claim-test-only');
let externalCalls=0;
const mock=createServer((q,a)=>{externalCalls++;q.on('data',()=>{});q.on('end',()=>{a.statusCode=503;a.end('mock fallback')});});await new Promise(ok=>mock.listen(port,'127.0.0.1',ok));
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const photo='public/mau/demo-guides/dinh-yen-mot-ngay-xem-det-chieu.jpg',bytes=readFileSync(photo);
async function createUser(n,role='user'){return (await db.query('insert into cham.users(name,email,password_hash,role) values($1,$2,$3,$4) returning id',[n,`${n}@example.invalid`,'fixture-only',role])).rows[0].id;}
async function person(id){const ctx=await browser.newContext({baseURL:base.origin,viewport:{width:390,height:844}});await ctx.addCookies([{name:'cham_l',value:'en',url:base.origin}]);if(id){const token=randomBytes(32).toString('base64url');await db.query('insert into cham.sessions(id,user_id,expires_at) values($1,$2,now()+interval \'1 hour\')',[createHash('sha256').update(token).digest('hex'),id]);await ctx.addCookies([{name:'cham_s',value:token,url:base.origin,httpOnly:true}]);}return {ctx,p:await ctx.newPage()};}
const count=async()=> (await db.query('select count(*)::int as n from cham.images')).rows[0].n;
const upload=(ctx,purpose)=>ctx.request.post('/api/anh',{headers:{'Content-Type':'image/jpeg',...(purpose?{'X-CHAM-Image-Purpose':purpose}:{})},data:bytes});
try{
 const [demo]=(await db.query(`select p.code,p.id,w.id as workshop_id,w.owner_id from cham.passports p join cham.workshops w on w.id=p.workshop_id where w.demo and w.status='approved' and p.status='active' and p.owner_id is null order by p.created_at,p.serial limit 1`)).rows;assert(demo);
 const [preview]=(await db.query("select id from cham.users where email='xemthu@cham.test' and guest")).rows;assert(preview);
 const claimant=await createUser('qa-claim-photo-owner'),otherId=await createUser('qa-claim-photo-other'),adminId=await createUser('qa-claim-photo-admin','admin');
 const anon=await person(),viewer=await person(preview.id),owner=await person(claimant),other=await person(otherId),seller=await person(demo.owner_id),admin=await person(adminId);
 const n=await count();assert.equal((await upload(anon.ctx,'claim-evidence')).status(),401);assert.equal((await upload(viewer.ctx,'claim-evidence')).status(),403);assert.equal(await count(),n);assert.equal(externalCalls,0);
 const p=owner.p;await p.goto('/p/'+demo.code);await p.getByText('Lost the box or the code?',{exact:true}).click();
 await p.getByText(/Redact unrelated personal information/).waitFor();
 await p.locator('dialog[open] input[type=file]').setInputFiles(photo);
 const field=p.locator('dialog[open] input[name=image]');await field.waitFor({state:"attached"});await p.waitForFunction(()=>!!document.querySelector('dialog[open] input[name=image]')?.value);const id=await field.inputValue();assert(id);
 const previewImage=p.locator('dialog[open] img[src="/anh/'+id+'"]');await previewImage.waitFor({state:"visible"});await p.waitForFunction(id=>{const img=document.querySelector('dialog[open] img[src="/anh/'+id+'"]');return img?.complete&&img.naturalWidth>0;},id);
 const [row]=(await db.query('select owner_id,secret,claim_evidence,mime,size,octet_length(bytes) as stored from cham.images where id=$1',[id])).rows;
 assert(row.secret&&row.claim_evidence&&row.owner_id===claimant&&row.mime==='image/jpeg'&&row.stored===row.size);assert.equal(await count(),n+1);assert.equal(externalCalls,0);
 for(const ctx of [anon.ctx,viewer.ctx,other.ctx,seller.ctx])assert.equal((await ctx.request.get('/anh/'+id)).status(),404);
 for(const ctx of [owner.ctx,admin.ctx]){const r=await ctx.request.get('/anh/'+id);assert.equal(r.status(),200);assert.match(r.headers()['cache-control'],/private, no-store/);}
 await p.getByLabel('Where and when did you buy it?').fill('Local QA fixture proof of purchase');await p.getByRole('button',{name:'Send to the workshop',exact:true}).click();await p.getByText('Your request has reached the workshop and is waiting.').waitFor();
 const [claim]=(await db.query('select user_id,workshop_id,image_id,status from cham.claim_requests where passport_id=$1 and user_id=$2',[demo.id,claimant])).rows;
 assert(claim?.image_id===id&&claim.workshop_id===demo.workshop_id&&claim.status==='open');assert.equal((await seller.ctx.request.get('/anh/'+id)).status(),200);assert.equal((await other.ctx.request.get('/anh/'+id)).status(),404);assert.equal(externalCalls,0);
 assert.equal((await upload(owner.ctx,'unknown')).status(),400);assert.equal(await count(),n+1);
 const ordinary=await upload(owner.ctx);assert.equal(ordinary.status(),200);const ordinaryId=(await ordinary.json()).id;const [ordinaryRow]=(await db.query('select secret,claim_evidence from cham.images where id=$1',[ordinaryId])).rows;assert.deepEqual(ordinaryRow,{secret:false,claim_evidence:false});assert.equal(externalCalls,1);assert.equal((await anon.ctx.request.get('/anh/'+ordinaryId)).status(),200);
 console.log('PASS claim evidence is private before any form submission, owner/admin only, no external media call; guest/preview upload rejected; assigned workshop access after consented request; generic upload unchanged.');
}finally{await browser.close();await db.end();mock.close();}
