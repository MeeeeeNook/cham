/** Disposable local DB/app + a local fake AI only. Never run against production. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomBytes, createHash } from 'node:crypto';
import { Client } from 'pg';
import { chromium } from '@playwright/test';
const dsn=new URL(process.env.DATABASE_URL||'http://invalid'), base=new URL(process.env.BASE||'http://127.0.0.1:3151');
assert.equal(dsn.hostname,'127.0.0.1');assert.equal(dsn.pathname,'/cham_recognition_test');assert.equal(base.hostname,'127.0.0.1');assert(!Object.keys(process.env).some(k=>/^CHAM.*_URL/.test(k)&&process.env[k]));
const port=Number(process.env.RECOGNITION_MOCK_PORT||3211);assert(port>=3200&&port<=3299);
let providerCalls=0, badProviderRequest=false;
const fake=createServer((q,a)=>{let b='';q.on('data',x=>b+=x);q.on('end',()=>{try{
  assert.equal(q.url,'/v1/messages');assert.equal(q.headers['x-api-key'],'recognition-test-only');const req=JSON.parse(b);assert(req.messages[0].content.some(p=>p.type==='image'&&p.source?.media_type==='image/jpeg'));providerCalls++;
  const guesses=[{name:'QA ceramic bowl',craft:'gom',sure:'cao',clues:'Round bowl'},{name:'QA lacquer bowl',craft:'sonmai',sure:'thấp',clues:'Smooth surface'},{name:'QA wood bowl',craft:'go',sure:'thấp',clues:'Wood grain'}];
  a.setHeader('content-type','application/json');a.end(JSON.stringify({content:[{type:'text',text:JSON.stringify({is_craft:true,guesses,ask:'Ask the maker.',match:[]})}]}));
}catch{badProviderRequest=true;a.statusCode=400;a.end('{}');}})});
await new Promise(ok=>fake.listen(port,'127.0.0.1',ok));
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const photo='public/mau/demo-guides/dinh-yen-mot-ngay-xem-det-chieu.jpg';
async function account(name,role='user') {const [u]= (await db.query(`insert into cham.users(name,email,password_hash,role) values($1,$2,'local-test-only',$3) returning id`,[name,`${name}@example.invalid`,role])).rows;return u.id;}
async function session(ctx,id){const token=randomBytes(32).toString('base64url');await db.query(`insert into cham.sessions(id,user_id,expires_at) values($1,$2,now()+interval '1 hour')`,[createHash('sha256').update(token).digest('hex'),id]);await ctx.addCookies([{name:'cham_s',value:token,url:base.origin,httpOnly:true}]);}
async function person(lang='en',id){const ctx=await browser.newContext({baseURL:base.origin,viewport:{width:390,height:844}});await ctx.addCookies([{name:'cham_l',value:lang,url:base.origin}]);if(id)await session(ctx,id);const p=await ctx.newPage();return {ctx,p};}
async function identify(p){await p.locator('input[type=file]').setInputFiles(photo);await p.getByRole('button',{name:/QA ceramic bowl/}).waitFor();await p.getByRole('button',{name:/QA ceramic bowl/}).click();}
const tally=async()=>({feedback:(await db.query('select count(*)::int as n from cham.recognitions')).rows[0].n,images:(await db.query('select count(*)::int as n from cham.images')).rows[0].n});
try{
  const before=await tally();assert.equal(before.feedback,0);
  for(const lang of ['en','vi']){
    const {ctx,p}=await person(lang);await p.goto('/nhan-dien');
    const selector=p.locator('input[type=file]');await selector.waitFor();
    for(let i=0;i<35;i++){if(await selector.evaluate(e=>document.activeElement===e))break;await p.keyboard.press('Tab');}
    assert(await selector.evaluate(e=>document.activeElement===e));
    assert(await p.locator('.recognition-picker').evaluate(e=>parseFloat(getComputedStyle(e).outlineWidth)>=3&&getComputedStyle(e).outlineStyle==='solid'));
    const info=p.locator('main p').filter({hasText:lang==='en'?'sent to an AI service':'gửi tới dịch vụ AI'}).first();await info.waitFor();
    assert(await info.evaluate(e=>Boolean(e.compareDocumentPosition(document.querySelector('input[type=file]'))&Node.DOCUMENT_POSITION_FOLLOWING)));
    await identify(p);assert.equal(await p.locator('input[type=checkbox]').count(),0);assert.equal(await p.getByRole('button',{name:lang==='en'?'Yes, this is it':'Đúng món này rồi',exact:true}).count(),0);
    const signIn=p.getByRole('link',{name:lang==='en'?'Sign in to give feedback':'Đăng nhập để góp ý',exact:true});assert.equal(await signIn.getAttribute('href'),'/dang-nhap?tiep=%2Fnhan-dien');
    await signIn.click();await p.waitForURL(u=>u.pathname==='/dang-nhap'&&u.searchParams.get('tiep')==='/nhan-dien');await ctx.close();
  }
  assert.deepEqual(await tally(),before);assert.equal(providerCalls,2);
  const [preview]=(await db.query("select id from cham.users where email='xemthu@cham.test' and guest and demo")).rows;assert(preview);
  const previewPerson=await person('en',preview.id);await previewPerson.p.goto('/nhan-dien');assert.equal(await previewPerson.p.locator('input[type=file]').count(),0);assert.equal(await previewPerson.p.locator('input[type=checkbox]').count(),0);
  await previewPerson.p.getByRole('button',{name:'Leave preview and sign in'}).waitFor();assert.equal(providerCalls,2);
  const ownerId=await account('qa-recognition-owner'), otherId=await account('qa-recognition-other'), adminId=await account('qa-recognition-admin','admin');
  const signed=await person('en',ownerId), anonymous=await person('en'), other=await person('en',otherId), admin=await person('en',adminId);const p=signed.p;
  let genericUploads=0,captured;
  p.on('request',r=>{if(r.url().includes('/api/anh'))genericUploads++;if(!captured&&r.method()==='POST'&&r.headers()['next-action']&&new URL(r.url()).pathname==='/nhan-dien'&&r.postData()?.includes('chosen'))captured={headers:r.headers(),body:r.postDataBuffer()};});
  await p.goto('/nhan-dien');await identify(p);
  const keep=p.locator('input[type=checkbox]'), submit=p.getByRole('button',{name:'Yes, this is it',exact:true});assert.equal(await keep.isChecked(),false);
  await submit.click();await p.getByText('Your feedback was saved without a photo. Thank you!').waitFor();
  const afterText=await tally();assert.deepEqual(afterText,{feedback:before.feedback+1,images:before.images});
  const [text]=(await db.query('select image_id from cham.recognitions where user_id=$1',[ownerId])).rows;assert.equal(text.image_id,null);
  assert(captured?.body);const {headers,body}=captured;for(const k of ['cookie','host','content-length'])delete headers[k];
  // Direct replay of text feedback from unsigned and preview contexts: no writes.
  for(const ctx of [anonymous.ctx,previewPerson.ctx]){await ctx.request.post('/nhan-dien',{headers,data:body});assert.deepEqual(await tally(),afterText);}
  await previewPerson.p.getByRole('button',{name:'Leave preview and sign in'}).click();await previewPerson.p.waitForURL(u=>u.pathname==='/dang-nhap'&&u.searchParams.get('tiep')==='/nhan-dien');
  // Force a DB failure after the private image insert. Transaction must roll back both.
  await db.query(`create function cham.qa_reject_recognition() returns trigger language plpgsql as $$ begin raise exception 'qa fixture failure'; end $$; create trigger qa_reject_recognition before insert on cham.recognitions for each row execute function cham.qa_reject_recognition()`);
  try{
    await p.getByRole('button',{name:/QA lacquer bowl/}).click();assert.equal(await keep.isChecked(),false);await keep.check();
    await p.route('**/nhan-dien',async r=>{if(r.request().method()==='POST'&&r.request().headers()['next-action'])await new Promise(ok=>setTimeout(ok,700));await r.continue();});
    await submit.click();await p.waitForFunction(()=>document.querySelector('input[type=file]').disabled&&document.querySelector('input[type=checkbox]').disabled&&Array.from(document.querySelectorAll('.pickrow')).every(e=>e.disabled));
    await p.getByText('The feedback or photo could not be saved. Try again, or uncheck photo retention to send feedback alone.').waitFor();assert(await keep.isChecked());assert.deepEqual(await tally(),afterText);
  }finally{await db.query('drop trigger qa_reject_recognition on cham.recognitions; drop function cham.qa_reject_recognition()');await p.unroute('**/nhan-dien');}
  await submit.click();await p.getByText('Your feedback and private photo were saved. Thank you!').waitFor();
  const afterPhoto=await tally();assert.deepEqual(afterPhoto,{feedback:afterText.feedback+1,images:afterText.images+1});
  const [stored]=(await db.query(`select i.id,i.secret,i.owner_id,i.mime,i.size,octet_length(i.bytes) as bytes,r.chosen from cham.recognitions r join cham.images i on i.id=r.image_id where r.user_id=$1`,[ownerId])).rows;
  assert(stored.secret&&stored.owner_id===ownerId&&stored.mime==='image/jpeg'&&stored.size===stored.bytes&&stored.size<=675000&&stored.chosen==='QA lacquer bowl');
  // Never print private image identifiers. Only the uploader and authorized admin can open it.
  for(const ctx of [anonymous.ctx,other.ctx])assert.equal((await ctx.request.get('/anh/'+stored.id)).status(),404);
  const previewCheck=await person('en',preview.id);assert.equal((await previewCheck.ctx.request.get('/anh/'+stored.id)).status(),404);await previewCheck.ctx.close();
  for(const ctx of [signed.ctx,admin.ctx]){const r=await ctx.request.get('/anh/'+stored.id);assert.equal(r.status(),200);assert.match(r.headers()['cache-control'],/private, no-store/);}
  assert.equal(genericUploads,0);assert.equal(providerCalls,3);assert.equal(badProviderRequest,false);
  console.log('PASS guest VI/EN recognition, keyboard visible focus/privacy notice, sign-in return; preview blocked without provider call; text only no image, anonymous/preview action rejected, atomic rollback on failure, pending controls lock, explicit private JPEG retained, owner/admin access only, no generic upload or extra provider calls.');
}finally{await browser.close();await db.end();fake.close();}
