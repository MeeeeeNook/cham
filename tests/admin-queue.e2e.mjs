// Local browser only, run after admin-queue.integration.ts in same migrated isolated DB.
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { chromium, devices } from '@playwright/test';
import pg from 'pg';
const base=new URL(process.env.BASE||'http://127.0.0.1:3162');
const database=new URL(process.env.ADMIN_QUEUE_TEST_DB||'postgres://127.0.0.1:5491/cham_admin_queue_test');
assert(['127.0.0.1','localhost'].includes(base.hostname)&&['127.0.0.1','localhost'].includes(database.hostname)&&database.pathname==='/cham_admin_queue_test','Disposable local fixture required');
const c=new pg.Client({connectionString:database.href});await c.connect();
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const token=randomBytes(32).toString('hex'),sid=createHash('sha256').update(token).digest('hex');
const q=await c.query("SELECT id FROM cham.users WHERE email='admin-queue@example.invalid' AND role='admin' AND NOT demo AND NOT guest AND NOT locked");assert.equal(q.rowCount,1);
await c.query('INSERT INTO cham.sessions(id,user_id,expires_at) VALUES($1,$2,now()+interval \'10 minutes\')',[sid,q.rows[0].id]);
const go=async(p,path)=>{const r=await p.goto(path,{waitUntil:'domcontentloaded',timeout:90000});assert.equal(r.status(),200,path);};
const overflow=async(p)=>{const dims=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert(dims[0]<=dims[1]+1,'Horizontal overflow '+dims);};
try{
 for(const [profile,mobile] of [['desktop',false],['mobile',true]]){
  const ctx=await browser.newContext({...(mobile?{...devices['iPhone 13'],defaultBrowserType:undefined}:{viewport:{width:1366,height:900}}),baseURL:base.origin});
  await ctx.addCookies([{name:'cham_s',value:token,url:base.origin,httpOnly:true},{name:'cham_l',value:'vi',url:base.origin}]);
  const p=await ctx.newPage();
  await go(p,'/quan-tri');
  for(const [key,count,url] of [['shops',8,'/quan-tri/co-so?loc=pending'],['edits',5,'/quan-tri/co-so?loc=sua'],['products',15,'/quan-tri/san-pham'],['posts',7,'/quan-tri/noi-dung?loc=pending'],['plans',4,'/quan-tri/goi'],['reports',67,'/quan-tri/bao-cao'],['comments',9,'/quan-tri/binh-luan?loc=bao']]){
    const row=p.locator('[data-queue="'+key+'"]');assert.equal(await row.locator('b').innerText(),String(count));assert.equal(await row.getAttribute('href'),url);
  }
  assert.equal(await p.locator('[data-queue-preview=dated] > a').count(),12);assert.equal(await p.locator('[data-queue-preview=edits] > a').count(),3);await p.getByText('Chưa lưu thời điểm gửi sửa',{exact:false}).waitFor();await overflow(p);
  await p.locator('[data-queue=reports]').click();await p.waitForURL('**/quan-tri/bao-cao');await p.getByText('qa-open-0',{exact:true}).waitFor();assert.equal(await p.locator('[data-report-id]').count(),30);assert(!(await p.locator('main').innerText()).includes('qa-closed-'));
  await p.getByRole('link',{name:'Trang sau',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('trang')==='2');assert.equal(await p.locator('[data-report-id]').count(),30);
  await p.getByRole('link',{name:'Trang sau',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('trang')==='3');assert.equal(await p.locator('[data-report-id]').count(),7);await p.getByText('qa-open-66',{exact:true}).waitFor();
  await p.getByRole('link',{name:'Đã xử lý 35',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('loc')==='xong'&&!u.searchParams.has('trang'));assert.equal(await p.locator('[data-report-id]').count(),30);assert.equal(await p.locator('[data-report-id] button').count(),0);
  await p.getByRole('link',{name:'Trang sau',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('loc')==='xong'&&u.searchParams.get('trang')==='2');assert.equal(await p.locator('[data-report-id]').count(),5);
  await p.getByRole('link',{name:'Tất cả 102',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('loc')==='tat-ca');assert.equal(await p.locator('[data-report-id]').count(),30);await overflow(p);
  await go(p,'/quan-tri/bao-cao?loc=tat-ca&trang=4');assert.equal(await p.locator('[data-report-id]').count(),12);
  // Only open reports render resolution trigger, even on mixed "All" page.
  for(const card of await p.locator('[data-report-id]').all()){const closed=(await card.locator('.tag').innerText())==='Đã xử lý';assert.equal(await card.getByRole('button',{name:'Đã xử lý',exact:true}).count(),closed?0:1);}
  await go(p,'/quan-tri/co-so?loc=sua&goi=starter');await p.getByRole('textbox',{name:'Tìm xưởng'}).fill('qa-edit');await p.getByRole('button',{name:'Tìm',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('loc')==='sua'&&u.searchParams.get('goi')==='starter'&&u.searchParams.get('q')==='qa-edit');
  await go(p,'/quan-tri/noi-dung?loc=pending&loai=guide');await p.getByRole('textbox',{name:'Tìm bài'}).fill('qa-pending');await p.getByRole('button',{name:'Tìm',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('loc')==='pending'&&u.searchParams.get('loai')==='guide'&&u.searchParams.get('q')==='qa-pending');
  await ctx.close();console.log('PASS '+profile+' counts all linked, reports stable 3/2/4 pages and filters, mixed action scope, search preserves filters');
 }
}finally{await browser.close();await c.query('DELETE FROM cham.sessions WHERE id=$1',[sid]);await c.end();}
