/** Local production build only. Simulated signed proof fixture, not physical NFC. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {chromium,devices} from '@playwright/test';
import pg from 'pg';
const base=new URL(process.env.BASE||'http://127.0.0.1:3169'),url=new URL(process.env.SCAN_STATS_DB||'http://invalid');
assert.equal(base.hostname,'127.0.0.1');assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/cham_scan_stats_test');
const f=JSON.parse(readFileSync(process.env.SCAN_STATS_FIXTURE,'utf8')), db=new pg.Client({connectionString:url.href});await db.connect();
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
async function context(session,lang='vi',mobile=false,once){
 const c=await browser.newContext({...(mobile?{...devices['iPhone 13'],defaultBrowserType:undefined}:{viewport:{width:1366,height:900}}),baseURL:base.origin});
 const cookies=[{name:'cham_l',value:lang,url:base.origin},{name:'cham_v',value:randomBytes(24).toString('hex'),url:base.origin}];
 if(session)cookies.push({name:'cham_s',value:session,url:base.origin,httpOnly:true});
 if(once)cookies.push({name:'cham_t',value:once,url:base.origin,httpOnly:true});
 await c.addCookies(cookies);return c;
}
try{
 for(const [lang,mobile] of [['vi',true],['en',false]]){
  const ctx=await context(f.owner,lang,mobile),p=await ctx.newPage(),en=lang==='en';
  for(const route of ['/xuong/'+f.real,'/xuong/'+f.real+'/thong-ke']){
   assert.equal((await p.goto(route)).status(),200);
   await p.getByText(en?'Distinct browser tokens':'Mã trình duyệt khác nhau',{exact:true}).waitFor();
   for(const [method,n] of [['link',4],['registered',1],['simulated',1],['legacyNfc',1]])assert.equal(await p.locator('[data-scan-method="'+method+'"] b').innerText(),String(n));
   assert.match(await p.locator('[data-scan-context]').innerText(),en?/Identified test\/demo: 2; not flagged as test: 3; legacy context unknown: 2/:/Đã nhận diện thử nghiệm\/minh họa: 2; chưa được đánh dấu là thử nghiệm: 3; dữ liệu cũ chưa rõ bối cảnh: 2/);
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert(!overflow,route);
  }
  assert.equal((await p.goto('/xuong/'+f.demo+'/thong-ke')).status(),200);
  assert.match(await p.locator('[data-scan-context]').innerText(),en?/all its figures are illustrative/:/chỉ để xem thử/);
  await ctx.close();
 }
 const admin=await context(f.admin),a=await admin.newPage();assert.equal((await a.goto('/quan-tri')).status(),200);
 for(const [label,n] of [['Không đánh dấu thử nghiệm',3],['Thử nghiệm tại xưởng không gắn demo',2],['Dữ liệu cũ chưa rõ bối cảnh',2],['Lượt mở xưởng minh họa',2]]){
  const card=a.locator('[data-scan-admin] .fig').filter({hasText:label});assert.equal(await card.locator('b').innerText(),String(n));
 }
 await admin.close();
 const manager=await context(f.manager),m=await manager.newPage();assert.equal((await m.goto('/lang')).status(),200);assert.match(await m.locator('[data-village-scan-context]').innerText(),/1 xưởng minh họa, 2 lượt mở minh họa.*2 lượt thử nghiệm.*2 lượt cũ/);
 await manager.close();
 // Route classifies the actual proof cookie and server-side account/demo flags, with existing deduplication.
 async function ping(session,once,k,code=f.apiCode,repeat=false){
  const c=await context(session,'vi',false,once);
  const r=await c.request.post('/api/quet',{data:{code,...(k?{k}:{})},headers:{'sec-fetch-site':'same-origin'}});assert.equal(r.status(),204);
  if(repeat)assert.equal((await c.request.post('/api/quet',{data:{code,...(k?{k}:{})},headers:{'sec-fetch-site':'same-origin'}})).status(),204);
  await c.close();
 }
 await ping(undefined,undefined,undefined,f.apiCode,true);
 await ping(undefined,f.regOnce,f.regProof);
 await ping(undefined,f.simOnce,f.simProof);
 await ping(f.demoUser,undefined,undefined);
 await ping(f.previewUser,undefined,undefined);
 await ping(undefined,undefined,f.regProof); // Valid signed string without original cookie is not a fresh proof.
 await ping(f.owner,undefined,undefined); // Workshop member unchanged: does not count.
 await ping(undefined,undefined,undefined,f.demoCode);
 const rows=(await db.query('select via,provenance,test_activity from cham.scans where passport_id=$1 order by id',[f.apiPassport])).rows;
 assert.deepEqual(rows,[{via:'qr',provenance:'qr_link',test_activity:false},{via:'nfc',provenance:'nfc_registered',test_activity:false},{via:'nfc',provenance:'nfc_simulated',test_activity:true},{via:'qr',provenance:'qr_link',test_activity:true},{via:'qr',provenance:'qr_link',test_activity:true},{via:'qr',provenance:'qr_link',test_activity:false}]);
 assert.equal((await db.query('select test_activity from cham.scans where passport_id=$1 order by id desc limit 1',[f.demoPassport])).rows[0].test_activity,true);
 console.log('PASS scan attribution UI desktop EN/mobile VI, demo/legacy/flagged scope across village/admin/workshop, existing dedup and member exclusion, actual signed fixture/virtual/missing-cookie/demo/preview contexts. No physical chip tested.');
}finally{await browser.close();await db.end();}
