// Real browser service-worker/offline test on local disposable fixture only.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { chromium, devices } from '@playwright/test';
import pg from 'pg';
import { OFFLINE_KEY, CACHE_NAME } from '../public/ngoai-tuyen/store.mjs';
const base=new URL(process.env.BASE||'http://127.0.0.1:3119');
const database=new URL(process.env.OFFLINE_TEST_DB||'postgres://127.0.0.1:5459/cham_offline_test');
const local=u=>['127.0.0.1','localhost','[::1]'].includes(u.hostname);
assert(local(base)&&local(database)&&database.pathname==='/cham_offline_test','Disposable local app and cham_offline_test DB only.');
const c=new pg.Client({connectionString:database.href});await c.connect();
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const shots=process.env.SHOTS;if(shots)mkdirSync(shots,{recursive:true});
const capture=async(p,name)=>{const w=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert(w[0]<=w[1]+1,`Overflow: ${w}`);if(shots)await p.screenshot({path:shots+'/'+name+'.png',fullPage:true});};
const step=s=>console.log('✓',s);
const go=(p,u)=>p.goto(u,{waitUntil:'domcontentloaded',timeout:90000});
try{
 const {rows:pp}=await c.query("select distinct on (p.product_id) p.code,p.claim_code,p.id,p.snapshot from cham.passports p join cham.products d on d.id=p.product_id join cham.workshops w on w.id=p.workshop_id where p.status='active' and p.owner_id is null and p.claimed_at is null and d.status='active' and w.status='approved' and w.demo order by p.product_id,p.serial limit 4");assert(pp.length>=2);
 for(const [mode,language] of [['desktop','en'],['mobile','vi']]){
  const en=language==='en',ctx=await browser.newContext({...(mode==='mobile'?{...devices['iPhone 13'],defaultBrowserType:undefined}:{viewport:{width:1366,height:900}}),baseURL:base.origin,locale:en?'en-US':'vi-VN',serviceWorkers:'allow'});
  await ctx.addCookies([{name:'cham_l',value:language,url:base.origin}]);let p=await ctx.newPage();p.setDefaultTimeout(30000);
  const one=pp[0],two=pp[1],name=en?one.snapshot.product.nameEn:one.snapshot.product.name,other=en?two.snapshot.product.nameEn:two.snapshot.product.name;
  const saveButton=en?'Save offline copy':'Lưu bản sao ngoại tuyến',openLink=en?'Open saved copies':'Mở bản sao đã lưu',nonce=randomBytes(4).toString('hex');
  // Desktop as anonymous. Mobile as a real locally authenticated claimant, exercising private online UI.
  let ownerName='',ownerEmail='',ownerId='';
  if(mode==='mobile'){
   ownerName='QA Offline Owner '+nonce;ownerEmail='qa-offline-'+nonce+'@cham.test';
   await go(p,'/dang-ky?tiep=/p/'+one.code);
   await p.getByLabel('Họ tên').fill(ownerName);await p.getByLabel('Số điện thoại hoặc email').fill(ownerEmail);
   await p.getByLabel('Mật khẩu',{exact:true}).fill('local-pass-offline-9');await p.getByRole('checkbox').check();await p.getByRole('button',{name:'Tạo tài khoản',exact:true}).click();
   await p.waitForURL(u=>u.pathname==='/p/'+one.code,{waitUntil:'domcontentloaded'});
   await p.getByLabel('Mã sở hữu, 6 ký tự').fill(one.claim_code);await p.getByRole('button',{name:'Đưa vào tủ đồ của tôi',exact:true}).click();
   await p.waitForURL(u=>u.pathname==='/p/'+one.code&&u.searchParams.get('nhan')==='1',{waitUntil:'domcontentloaded'});
   await p.getByText('Món này đứng tên bạn',{exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:saveButton,exact:true}).count(),0);
   ownerId=(await c.query('select id from cham.users where email=$1',[ownerEmail])).rows[0].id;
  }
  await go(p,'/p/'+one.code);await p.getByRole('heading',{name,exact:true}).waitFor();assert.equal(await p.evaluate(()=>localStorage.getItem('cham.offline.public-copies.v1')),null);
  // No save control when displaying a proof-like URL.
  await go(p,'/p/'+one.code+'?chu=invalid-proof');assert.equal(await p.getByRole('button',{name:saveButton,exact:true}).count(),0);
  // A known broken record may not offer offline storage even though the item remains public.
  const previousHash=(await c.query('select snapshot_hash from cham.passports where id=$1',[one.id])).rows[0].snapshot_hash;
  try{await c.query('update cham.passports set snapshot_hash=$1 where id=$2',['0'.repeat(64),one.id]);await go(p,'/p/'+one.code);assert.equal(await p.getByRole('button',{name:saveButton,exact:true}).count(),0);}finally{await c.query('update cham.passports set snapshot_hash=$1 where id=$2',[previousHash,one.id]);}
  await go(p,'/p/'+one.code);await p.getByRole('button',{name:saveButton,exact:true}).click();
  await p.getByText(en?/^Saved\. Open saved copies/:/^Đã lưu\. Mở bản sao đã lưu/).waitFor();
  await p.getByRole('button',{name:saveButton,exact:true}).click();await p.getByText(en?/^Saved\. Open saved copies/:/^Đã lưu\. Mở bản sao đã lưu/).waitFor();
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).length,OFFLINE_KEY),1);
  await go(p,'/p/'+two.code);await p.getByRole('button',{name:saveButton,exact:true}).click();await p.getByText(en?/^Saved\. Open saved copies/:/^Đã lưu\. Mở bản sao đã lưu/).waitFor();await capture(p,mode+'-online-save');
  const state=await p.evaluate(async({key,cache})=>{
   const reg=await navigator.serviceWorker.getRegistration('/ngoai-tuyen/');
   return {storage:localStorage.getItem(key),cache:(await (await caches.open(cache)).keys()).map(x=>new URL(x.url).pathname),scope:reg.scope,script:reg.active.scriptURL,controlled:!!navigator.serviceWorker.controller};
  },{key:OFFLINE_KEY,cache:CACHE_NAME});
  assert.equal(state.controlled,false,'Passport must never be controlled by offline worker');
  assert.equal(new URL(state.scope).pathname,'/ngoai-tuyen/');assert.equal(new URL(state.script).pathname,'/ngoai-tuyen/sw.js');
  assert.deepEqual(state.cache.sort(),['/ngoai-tuyen/index.html','/ngoai-tuyen/offline.css','/ngoai-tuyen/offline.mjs','/ngoai-tuyen/store.mjs'].sort());
  const entries=JSON.parse(state.storage);assert.equal(entries.length,2);
  for(const e of entries){assert.deepEqual(Object.keys(e).sort(),['item','savedAt']);assert(Object.keys(e.item).every(k=>['title','craft','materials','technique','illustrative'].includes(k)));}
  for(const secret of [one.code,one.claim_code,one.id,two.code,two.id,two.claim_code,ownerName,ownerEmail,ownerId,one.snapshot.workshop.name,one.snapshot.artisan?.name].filter(Boolean))assert(!state.storage.includes(secret),`private field persisted: ${secret}`);
  await p.getByRole('link',{name:openLink,exact:true}).click();await p.waitForURL(u=>u.pathname==='/ngoai-tuyen/index.html');
  const library=p.url();await p.close();
  await ctx.setOffline(true);p=await ctx.newPage();p.setDefaultTimeout(30000);
  await go(p,library);await p.getByRole('heading',{name:en?'Offline copies':'Bản sao ngoại tuyến',exact:true}).waitFor();await p.getByRole('heading',{name,exact:true}).waitFor();await p.getByRole('heading',{name:other,exact:true}).waitFor();
  assert.match(await p.locator('#warning').innerText(),en?/cannot be verified/:/không thể xác minh/);assert.equal(await p.locator('#verify').getAttribute('aria-disabled'),'true');assert.equal(await p.locator('.brand').getAttribute('aria-disabled'),'true');
  assert.equal(await p.getByText(en?'Illustrative data, not a record of a real piece.':'Dữ liệu minh họa, không phải hồ sơ món đồ thật.',{exact:true}).count(),2);
  const offlineHtml=await p.locator('main').innerText();for(const secret of [one.code,one.claim_code,ownerName,ownerEmail,ownerId].filter(Boolean))assert(!offlineHtml.includes(secret));
  assert.equal(await p.getByRole('button',{name:/Claim|Transfer|Sang tên|Đưa vào tủ đồ/}).count(),0);
  await capture(p,mode+'-offline-reopen');
  const blocked=await ctx.newPage();let failed=false;try{await blocked.goto('/p/'+one.code,{waitUntil:'domcontentloaded',timeout:5000});}catch{failed=true;}finally{await blocked.close();}assert(failed,'Original online passport must not be served offline by this worker');
  await p.getByRole('button',{name:en?'VI':'EN',exact:true}).click();await p.getByRole('heading',{name:en?'Bản sao ngoại tuyến':'Offline copies',exact:true}).waitFor();assert.equal(new URL(p.url()).searchParams.get('lang'),en?'vi':'en');await p.getByRole('button',{name:en?'EN':'VI',exact:true}).click();
  await p.getByRole('button',{name:(en?'Remove copy ':'Bỏ bản sao ')+other,exact:true}).click();await p.getByRole('heading',{name:other,exact:true}).waitFor({state:'detached'});assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).length,OFFLINE_KEY),1);
  await ctx.setOffline(false);await p.locator('#verify[href="/quet"]').waitFor();await p.locator('#verify').click();await p.waitForURL(u=>u.pathname==='/quet');await go(p,'/p/'+one.code);await p.getByRole('heading',{name,exact:true}).waitFor();
  if(mode==='mobile')await p.getByText('Món này đứng tên bạn',{exact:true}).waitFor();
  await go(p,library);p.once('dialog',d=>d.accept());await p.getByRole('button',{name:en?'Clear copies and offline cache':'Xóa bản sao và bộ nhớ ngoại tuyến',exact:true}).click();
  await p.getByText(en?'Copies and offline cache cleared.':'Đã xóa bản sao và bộ nhớ ngoại tuyến.',{exact:true}).waitFor();
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),OFFLINE_KEY),null);assert.equal(await p.evaluate(k=>caches.has(k),CACHE_NAME),false);
  assert.equal(await p.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration('/ngoai-tuyen/'))),false);
  await ctx.close();step(mode+': actual offline reopen, no private data/cache, language switch, removal, online verification and clear');
 }
}finally{await browser.close();await c.end();}
