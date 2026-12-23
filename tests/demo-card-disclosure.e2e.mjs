// Local-only integration check; use fresh migrated/seeded cham_mobile_ab DB.
// DATABASE_URL=postgresql://...@127.0.0.1:5474/cham_mobile_ab BASE=http://127.0.0.1:3143 CHROME=/tmp/cham-chromium/chromium node tests/demo-card-disclosure.e2e.mjs
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { chromium } from '@playwright/test';
const url=new URL(process.env.DATABASE_URL||'http://invalid');
assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&url.pathname==='/cham_mobile_ab','Disposable local DB only');
const base=new URL(process.env.BASE||'http://127.0.0.1:3143');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname),'Disposable local app only');
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
let owner,workshop;
const productSlug='qa-disclosure-real-fixture', shopSlug='qa-disclosure-real-shop';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
try{
 const u=await db.query("insert into cham.users(name,email,password_hash,demo) values('QA disclosure fixture','qa-disclosure@cham.test','local-only-no-login',false) returning id"); owner=u.rows[0].id;
 const w=await db.query("insert into cham.workshops(slug,name,owner_id,craft,address,province,phone,status,demo) values($1,'QA disclosure workshop',$2,'gom','','Hà Nội','','approved',false) returning id",[shopSlug,owner]); workshop=w.rows[0].id;
 await db.query("insert into cham.products(workshop_id,slug,name,name_en,craft,status) values($1,$2,'QA disclosure product','QA disclosure product','gom','active')",[workshop,productSlug]);
 for(const locale of ['vi-VN','en-US']){
  const ctx=await browser.newContext({locale,viewport:{width:393,height:851}}),p=await ctx.newPage(),label=locale==='vi-VN'?'Minh họa':'Demo';
  const go=async path=>{const r=await p.goto(new URL(path,base).href,{waitUntil:'load'});assert.equal(r.status(),200);};
  const cardText=async sel=>await p.locator(sel).allTextContents();
  const demoOnly=async sel=>{const rows=await cardText(sel);assert(rows.length>0,sel);assert(rows.every(x=>x.toLocaleLowerCase().includes(label.toLocaleLowerCase())),`Demo disclosure missing: ${sel}`);};
  const realOnly=async sel=>{const card=p.locator(sel);assert.equal(await card.count(),1);assert(!(await card.innerText()).toLocaleLowerCase().includes(label.toLocaleLowerCase()),`Real fixture incorrectly labeled demo: ${sel}`);};
  const excludeRealProduct=`:not([href="/san-pham/${productSlug}"])`;
  await go('/san-pham'); assert.equal(await p.locator('.pc').evaluateAll(cards=>cards.filter(c=>/\((?:minh họa|demo)\)\s*$/iu.test(c.querySelector('h3')?.textContent||'')&&c.querySelector('.demo-badge')).length),0); await demoOnly('.pgrid .pc'+excludeRealProduct); await realOnly(`.pgrid .pc[href="/san-pham/${productSlug}"]`);
  await go('/nha-ban'); await demoOnly('.sgrid .sc:not([href="/nha-ban/'+shopSlug+'"])'); await realOnly(`.sgrid .sc[href="/nha-ban/${shopSlug}"]`);
  await go('/'); await demoOnly('.mos a'+excludeRealProduct); await realOnly(`.mos a[href="/san-pham/${productSlug}"]`);
  await go('/lang-nghe/bat-trang'); if(await p.locator('.pgrid .pc').count())await demoOnly('.pgrid .pc');if(await p.locator('.sgrid .sc').count())await demoOnly('.sgrid .sc');
  await go('/tim?q=gom'); if(await p.locator('.pgrid .pc'+excludeRealProduct).count())await demoOnly('.pgrid .pc'+excludeRealProduct);
  await ctx.close();console.log('✓',locale,'all listed demo cards labeled, non-demo fixture unlabeled');
 }
}finally{
 await browser.close();
 if(workshop)await db.query('delete from cham.products where workshop_id=$1',[workshop]);
 if(workshop)await db.query('delete from cham.workshops where id=$1',[workshop]);
 if(owner)await db.query('delete from cham.users where id=$1',[owner]);
 await db.end();
}
