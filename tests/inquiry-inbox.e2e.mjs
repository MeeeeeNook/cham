// Local production-build E2E. Disposable DB and synthetic sessions only.
import assert from 'node:assert/strict';
import { readFileSync,mkdirSync } from 'node:fs';
import { chromium,devices } from '@playwright/test';
import pg from 'pg';
const base=new URL(process.env.BASE||'http://127.0.0.1:3138');
const database=new URL(process.env.INBOX_TEST_DB||'postgres://127.0.0.1:5473/cham_inbox_test');
assert(['127.0.0.1','localhost'].includes(base.hostname)&&['127.0.0.1','localhost'].includes(database.hostname)&&database.pathname==='/cham_inbox_test','Disposable local fixture only');
const f=JSON.parse(readFileSync(process.env.INBOX_FIXTURE,'utf8')),path='/xuong/'+f.workshop+'/khach-hoi';
const db=new pg.Client({connectionString:database.href});await db.connect();
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const shots=process.env.SHOTS;if(shots)mkdirSync(shots,{recursive:true});
const go=(p,u)=>p.goto(path+u,{waitUntil:'domcontentloaded',timeout:90000});
const capture=async(p,n)=>{const w=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert(w[0]<=w[1]+1,'Overflow '+w+' at '+n);if(shots){await p.locator('[data-inbox-range]').scrollIntoViewIfNeeded();await p.screenshot({path:shots+'/'+n+'.png'});}};
async function scene(lang,mobile=false,session=f.session){
 const ctx=await browser.newContext({...(mobile?{...devices['iPhone 13'],defaultBrowserType:undefined}:{viewport:{width:1366,height:900}}),baseURL:base.origin});
 await ctx.addCookies([{name:'cham_s',value:session,url:base.origin,httpOnly:true},{name:'cham_l',value:lang,url:base.origin}]);
 const p=await ctx.newPage();p.setDefaultTimeout(30000);return {ctx,p};
}
const card=(p,text)=>p.locator('[data-inquiry-card]').filter({hasText:text});
const row=async id=>(await db.query('SELECT status,reply,shown FROM cham.inquiries WHERE id=$1',[id])).rows[0];
const notices=async body=>(await db.query('SELECT count(*)::int n FROM cham.notifications WHERE user_id=$1 AND body=$2',[f.customer,body])).rows[0].n;
try{
 for(const [lang,mobile] of [['en',false],['vi',true]]){
  const en=lang==='en',{ctx,p}=await scene(lang,mobile);
  assert.equal((await go(p,'')).status(),200);
  await p.getByRole('link',{name:en?'Unanswered 108':'Chưa trả lời 108',exact:true}).waitFor();
  assert.equal(await p.locator('[data-inquiry-card]').count(),30);
  await p.getByRole('link',{name:en?'Completed 38':'Đã xong 38',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('muc')==='xong');await p.locator('[data-inquiry-status="answered"]').first().waitFor();
  assert.equal(await p.locator('[data-inquiry-card]').count(),30);assert.equal(await p.locator('[data-inquiry-status="new"]').count(),0);
  assert.match(await p.locator('[data-inbox-range]').innerText(),/1–30/);
  const first=await p.locator('[data-inquiry-card] > p.pre:not(.msg)').allTextContents();
  await capture(p,lang+'-completed');
  await p.getByRole('link',{name:en?'Next':'Trang sau',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('muc')==='xong'&&u.searchParams.get('trang')==='2');
  await p.locator('[data-inbox-range]').filter({hasText:/31–38/}).waitFor();
  assert.equal(await p.locator('[data-inquiry-card]').count(),8);
  assert.match(await p.locator('main').innerText(),/OLD COMPLETED/);
  const second=await p.locator('[data-inquiry-card] > p.pre:not(.msg)').allTextContents();assert(!second.some(x=>first.includes(x)));
  await capture(p,lang+'-older');
  await p.getByRole('link',{name:en?'Lost codes: 40 open / 65 total':'Xin lại mã: 40 chờ / 65 tổng',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('muc')==='ma');await p.locator('[data-claim-card]').first().waitFor();
  assert.equal(await p.locator('[data-claim-status="open"]').count(),30);
  await p.getByRole('link',{name:en?'Next':'Trang sau',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('muc')==='ma'&&u.searchParams.get('trang')==='2');await p.locator('[data-inbox-range]').filter({hasText:/31–60/}).waitFor();
  assert.equal(await p.locator('[data-claim-status="open"]').count(),10);assert.equal(await p.locator('[data-claim-status="rejected"]').count(),20);
  await p.getByRole('link',{name:en?'Next':'Trang sau',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('trang')==='3');await p.locator('[data-inbox-range]').filter({hasText:/61–65/}).waitFor();
  assert.equal(await p.locator('[data-claim-status="rejected"]').count(),5);await capture(p,lang+'-claim-history');
  await ctx.close();
 }
 const guest=await scene('en',false,f.previewSession);await go(guest.p,'');assert.equal(await guest.p.locator('[data-inquiry-card]').count(),1);assert((await guest.p.locator('main').innerText()).includes('PREVIEW PRIVATE NEW'));assert(!(await guest.p.locator('main').innerText()).includes('xemthu@cham.test'));
 await go(guest.p,'?muc=xong');assert.equal(await guest.p.locator('[data-inquiry-card]').count(),1);assert((await guest.p.locator('main').innerText()).includes('PREVIEW PRIVATE DONE'));await go(guest.p,'?muc=ma');assert.equal(await guest.p.locator('[data-claim-card]').count(),0);assert.equal((await guest.p.goto('/xuong/'+f.otherWorkshop+'/khach-hoi')).status(),404);await guest.ctx.close();
 const a=await scene('vi'),b=await scene('en');
 await go(a.p,'');await go(b.p,'');
 const a1=card(a.p,'QA STALE ANSWER TARGET'),b1=card(b.p,'QA STALE ANSWER TARGET');
 await a1.getByLabel('Trả lời',{exact:true}).fill('UI winner reply');await b1.getByLabel('Reply',{exact:true}).fill('UI stale overwrite');
 await a1.getByRole('button',{name:'Gửi trả lời',exact:true}).click();await a.p.getByRole('link',{name:'Chưa trả lời 107',exact:true}).waitFor();assert.equal((await row(f.answer)).reply,'UI winner reply');
 await b1.getByRole('button',{name:'Send reply',exact:true}).click();await b.p.getByText('This message has already been handled elsewhere. Refresh the page to see the result.',{exact:true}).waitFor();assert.equal((await row(f.answer)).reply,'UI winner reply');assert.equal(await notices('UI winner reply'),1);assert.equal(await notices('UI stale overwrite'),0);
 // Second pair: a stale answer must not reopen a request closed from another tab.
 const a2=card(a.p,'QA STALE CLOSE TARGET'),b2=card(b.p,'QA STALE CLOSE TARGET');
 await b2.getByLabel('Reply',{exact:true}).fill('UI stale reopen');
 const response=a.p.waitForResponse(r=>r.request().method()==='POST'&&!!r.request().headers()['next-action']);
 await a2.getByRole('button',{name:'Đã gọi, đóng lại',exact:true}).click();const closedAction=await response;const raw=(await closedAction.body()).toString('utf8');
 // Chromium may decode text/x-component without a charset as Windows-1252
 // before Playwright exposes the bytes. Recover original UTF-8 only on that
 // observed encoding mismatch, then still require exact success text.
 const inverse1252=new Map(Array.from({length:256},(_,i)=>[new TextDecoder('windows-1252').decode(Uint8Array.of(i)),i]));
 const decoded=raw.includes('Đã đóng tin này')?raw:Buffer.from(Array.from(raw,ch=>inverse1252.get(ch)??63)).toString('utf8');
 assert.match(decoded,/Đã đóng tin này/);await a.p.getByRole('link',{name:'Chưa trả lời 106',exact:true}).waitFor();assert.equal((await row(f.close)).status,'closed');
 await b2.getByRole('button',{name:'Send reply',exact:true}).click();await b2.getByText('This message has already been handled elsewhere. Refresh the page to see the result.',{exact:true}).waitFor();
 const closed=await row(f.close);assert.equal(closed.status,'closed');assert.equal(closed.reply,'');assert.equal(await notices('UI stale reopen'),0);
 await go(a.p,'?muc=xong');await a.p.getByRole('link',{name:'Đã xong 40',exact:true}).waitFor();assert.equal(await a.p.locator('[data-inquiry-status="closed"]').filter({hasText:'QA STALE CLOSE TARGET'}).count(),1);
 await a.ctx.close();await b.ctx.close();
 console.log('PASS 101+ newer messages, old completed + claims visible via pages, EN desktop / VI mobile, guest scoped, stale two-tab overwrite and reopen blocked, one registered notice.');
}finally{await browser.close();await db.end();}
