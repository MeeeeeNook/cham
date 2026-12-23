// Production-build browser test using disposable synthetic DB. Never claims tested physical hardware.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
import pg from 'pg';
const base=new URL(process.env.BASE||'http://127.0.0.1:3137');
const database=new URL(process.env.NFC_TEST_DB||'postgres://127.0.0.1:5472/cham_nfc_catalog_test');
assert(['127.0.0.1','localhost'].includes(base.hostname)&&['127.0.0.1','localhost'].includes(database.hostname)&&database.pathname==='/cham_nfc_catalog_test','Disposable local fixture only');
const c=new pg.Client({connectionString:database.href});await c.connect();
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const shots=process.env.SHOTS;if(shots)mkdirSync(shots,{recursive:true});
const physical=['both','enabled'],virtual=['both','demo-virtual','virtual'];
const go=(p,path)=>p.goto(path,{waitUntil:'domcontentloaded',timeout:90000});
async function cards(p){return (await p.locator('.pgrid .pc').evaluateAll(a=>a.map(x=>new URL(x.href).pathname.split('/').at(-1).replace('qa-nfc-','')))).sort();}
const tagRow=p=>p.locator('.sp > div').filter({has:p.locator('dt').filter({hasText:/^(Tem|Tag)$/})}).locator('dd');
const capture=async(p,name)=>{const sizes=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert(sizes[0]<=sizes[1]+1,'Horizontal overflow '+sizes);if(shots)await p.screenshot({path:shots+'/'+name+'.png',fullPage:true});};
try{
 for(const [label,mobile,lang] of [['desktop-en',false,'en'],['mobile-vi',true,'vi']]){
  const en=lang==='en',ctx=await browser.newContext({...(mobile?{...devices['iPhone 13'],defaultBrowserType:undefined}:{viewport:{width:1366,height:900}}),baseURL:base.origin});await ctx.addCookies([{name:'cham_l',value:lang,url:base.origin}]);const p=await ctx.newPage();
  await go(p,'/san-pham?nfc=1');assert.deepEqual(await cards(p),physical);assert.equal(await p.locator('.pgrid [data-nfc-record]').count(),2);
  const filter=p.locator('.fil');if(!await filter.locator('a[href*="nfc=demo"]').isVisible())await filter.locator('summary').click();
  await p.getByRole('link',{name:en?'Enabled physical NFC record':'Hồ sơ NFC vật lý đang bật',exact:true}).waitFor();
  assert.equal(await p.getByRole('link',{name:en?'Enabled physical NFC record':'Hồ sơ NFC vật lý đang bật',exact:true}).getAttribute('aria-current'),'true');
  assert.equal(await p.locator('.pgrid .pc').filter({hasText:'enabled'}).locator('[data-nfc-record]').innerText(),en?'Physical NFC record':'Hồ sơ NFC vật lý');
  await capture(p,label+'-physical');
  await p.getByRole('link',{name:en?'Simulated NFC':'NFC mô phỏng',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('nfc')==='demo');
  await p.locator('.pgrid .pc[href$=qa-nfc-demo-virtual]').waitFor();assert.deepEqual(await cards(p),virtual);assert.equal(await p.locator('.pgrid [data-nfc-record]').count(),3);
  assert.equal(await p.locator('.pgrid .pc').filter({hasText:'demo-virtual'}).locator('[data-nfc-record]').innerText(),en?'Simulated NFC':'NFC mô phỏng');
  await capture(p,label+'-virtual');
  for(const key of ['enabled','disabled','recalled','virtual','qr-only','no-passport','mismatch','both','demo-virtual','demo-physical']){
   assert.equal((await go(p,'/san-pham/qa-nfc-'+key)).status(),200,key);
   const row=await tagRow(p).count()?await tagRow(p).innerText():'';
   const physicalExpected=physical.includes(key), virtualExpected=virtual.includes(key);
   assert.equal(row.includes(en?'Enabled physical NFC record':'Hồ sơ NFC vật lý đang bật'),physicalExpected,key);
   assert.equal(row.includes(en?'Simulated NFC (not a physical chip)':'NFC mô phỏng (không phải chip thật)'),virtualExpected,key);
   if(['recalled','no-passport'].includes(key)){assert.equal(row,'');assert.equal(await p.locator('.ownl').count(),0);await p.getByText(en?'There are no active passports for this product. Ask the workshop for details.':'Chưa có hộ chiếu đang hoạt động cho món này. Hỏi xưởng nếu cần.',{exact:true}).waitFor();}
   else assert(row.startsWith('QR'),key);
   if(physicalExpected)assert.equal(await p.locator('[data-nfc-notice] a[href="/huong-dan"]').count(),1);
   if(virtualExpected)assert.equal(await p.locator('[data-nfc-notice] a[href="/tem-mau#nfc"]').count(),1);
   if(physicalExpected||virtualExpected)await capture(p,label+'-'+key);
  }
  assert.equal((await go(p,'/san-pham/qa-nfc-hidden')).status(),404);assert.equal((await go(p,'/san-pham/qa-nfc-suspended-item')).status(),404);
  await go(p,'/tem-mau#nfc');assert.equal(await p.locator('#nfc button').count(),1);
  await ctx.close();
 }
 // Revoke demo simulator availability, not the virtual tag on a non-demo shop.
 const row=(await c.query("SELECT t.id FROM cham.nfc_tags t JOIN cham.workshops w ON w.id=t.workshop_id WHERE w.slug='qa-nfc-demo' AND t.virtual")).rows[0];assert(row);
 await c.query('UPDATE cham.nfc_tags SET disabled=true WHERE id=$1',[row.id]);
 try{
  const ctx=await browser.newContext({baseURL:base.origin});await ctx.addCookies([{name:'cham_l',value:'en',url:base.origin}]);const p=await ctx.newPage();
  await go(p,'/tem-mau#nfc');assert.equal(await p.locator('#nfc button').count(),0);await p.getByText('No active simulated tag is available to try right now.',{exact:false}).waitFor();
  await go(p,'/san-pham/qa-nfc-virtual');assert.equal(await p.locator('[data-nfc-notice] a[href="/hoi-dap"]').count(),1);
  await go(p,'/san-pham?nfc=demo');assert.deepEqual(await cards(p),['both','virtual']);await ctx.close();
 }finally{await c.query('UPDATE cham.nfc_tags SET disabled=false WHERE id=$1',[row.id]);}
 console.log('PASS production catalog/detail EN desktop + VI mobile; active/disabled/recalled/virtual/mismatch/no-passport; demo simulator unavailable fallback; no overflow');
}finally{await browser.close();await c.end();}
