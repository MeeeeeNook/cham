/** Local-only actual report form. Seed demo BEFORE configuring the local media mock. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Client } from 'pg';
import { chromium } from '@playwright/test';
const dsn=new URL(process.env.DATABASE_URL||'http://invalid'),base=new URL(process.env.BASE||'http://127.0.0.1:3151');
assert.equal(dsn.hostname,'127.0.0.1');assert.equal(dsn.pathname,'/cham_report_upload_test');assert.equal(base.hostname,'127.0.0.1');assert(!Object.keys(process.env).some(k=>/^CHAM.*_URL/.test(k)&&process.env[k]));
const port=Number(process.env.REPORT_MEDIA_MOCK_PORT||3226);assert(port>=3200&&port<=3299);
assert.equal(process.env.MEDIA_URL,`http://127.0.0.1:${port}`);assert.equal(process.env.MEDIA_SECRET,'report-test-only');
let externalCalls=0;
const mock=createServer((q,a)=>{externalCalls++;q.on('data',()=>{});q.on('end',()=>{a.statusCode=503;a.end('mock fallback')});});await new Promise(ok=>mock.listen(port,'127.0.0.1',ok));
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const photo='public/mau/demo-guides/dinh-yen-mot-ngay-xem-det-chieu.jpg',bytes=readFileSync(photo);
async function createUser(n,role='user'){return (await db.query('insert into cham.users(name,email,password_hash,role) values($1,$2,$3,$4) returning id',[n,`${n}@example.invalid`,'fixture-only',role])).rows[0].id;}
async function person(id){const ctx=await browser.newContext({baseURL:base.origin,viewport:{width:390,height:844}});await ctx.addCookies([{name:'cham_l',value:'en',url:base.origin}]);if(id){const token=randomBytes(32).toString('base64url');await db.query('insert into cham.sessions(id,user_id,expires_at) values($1,$2,now()+interval \'1 hour\')',[createHash('sha256').update(token).digest('hex'),id]);await ctx.addCookies([{name:'cham_s',value:token,url:base.origin,httpOnly:true}]);}return {ctx,p:await ctx.newPage()};}
const count=async()=> (await db.query('select count(*)::int as n from cham.images')).rows[0].n;
const upload=(ctx,purpose)=>ctx.request.post('/api/anh',{headers:{'Content-Type':'image/jpeg',...(purpose?{'X-CHAM-Image-Purpose':purpose}:{})},data:bytes});

try{
 const [preview]=(await db.query("select id from cham.users where email='xemthu@cham.test' and guest")).rows;assert(preview);
 const ownerId=await createUser('qa-report-owner'),otherId=await createUser('qa-report-other'),adminId=await createUser('qa-report-admin','admin');
 const anon=await person(),viewer=await person(preview.id),owner=await person(ownerId),other=await person(otherId),admin=await person(adminId);
 const n=await count();
 assert.equal((await upload(anon.ctx,'report-evidence')).status(),401);
 assert.equal((await upload(viewer.ctx,'report-evidence')).status(),403);
 assert.equal(await count(),n);assert.equal(externalCalls,0);
 const p=owner.p;await p.goto('/bao-cao');
 await p.getByText(/Redact unrelated personal information/).waitFor();
 await p.locator('input[type=file]').setInputFiles(photo);
 const field=p.locator('input[name=image]');await field.waitFor({state:'attached'});
 await p.waitForFunction(()=>!!document.querySelector('input[name=image]')?.value);
 const id=await field.inputValue();assert(id);
 await p.waitForFunction(id=>{let i=document.querySelector('img[src="/anh/'+id+'"]');return i?.complete&&i.naturalWidth>0;},id);
 const [row]=(await db.query('select owner_id,secret,claim_evidence,report_evidence,mime,size,octet_length(bytes) as stored from cham.images where id=$1',[id])).rows;
 assert(row.secret&&row.report_evidence&&!row.claim_evidence&&row.owner_id===ownerId&&row.mime==='image/jpeg'&&row.stored===row.size);
 assert.equal(await count(),n+1);assert.equal(externalCalls,0);
 for(const ctx of [anon.ctx,viewer.ctx,other.ctx]){const r=await ctx.request.get('/anh/'+id);assert.equal(r.status(),404);assert.match(r.headers()['cache-control'],/no-store/);}
 for(const ctx of [owner.ctx,admin.ctx]){const r=await ctx.request.get('/anh/'+id);assert.equal(r.status(),200);assert.match(r.headers()['cache-control'],/private, no-store/);}
 await p.getByLabel('What happened?').selectOption('fake');await p.getByLabel('Tell us more').fill('Synthetic local report evidence fixture');
 await p.getByRole('button',{name:'Send report',exact:true}).click();await p.getByText(/We have received your report|Report received/).waitFor();
 const [report]=(await db.query('select reporter_id,image_id from cham.reports where reporter_id=$1',[ownerId])).rows;assert.equal(report.image_id,id);
 assert.equal((await other.ctx.request.get('/anh/'+id)).status(),404);assert.equal(externalCalls,0);
 await admin.p.goto('/quan-tri/bao-cao'); const img=admin.p.locator('img[src="/anh/'+id+'"]'); await img.waitFor({state:'visible'});
 await admin.p.waitForFunction(id=>{let i=document.querySelector('img[src="/anh/'+id+'"]');return i?.complete&&i.naturalWidth>0;},id);
 const ordinary=await upload(owner.ctx);assert.equal(ordinary.status(),200);const oid=(await ordinary.json()).id;
 const [o]=(await db.query('select secret,claim_evidence,report_evidence from cham.images where id=$1',[oid])).rows;
 assert.deepEqual(o,{secret:false,claim_evidence:false,report_evidence:false});assert.equal(externalCalls,1);assert.equal((await anon.ctx.request.get('/anh/'+oid)).status(),200);
 console.log('PASS actual report upload private from first write, owner/admin only, no external media call, admin image visible; guest/preview blocked and ordinary upload unchanged.');
}finally{await browser.close();await db.end();mock.close();}
