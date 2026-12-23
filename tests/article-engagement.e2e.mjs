/** Local only. A controlled visibility-state override simulates a hidden document in the fixture browser. */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { Client } from 'pg';
import { chromium } from '@playwright/test';
const dsn=new URL(process.env.DATABASE_URL||'http://invalid'),base=new URL(process.env.BASE||'http://127.0.0.1:3167');
assert.equal(dsn.hostname,'127.0.0.1');assert.equal(dsn.pathname,'/cham_article_engagement_browser_test');assert.equal(base.hostname,'127.0.0.1');
const db=new Client({connectionString:dsn.href});await db.connect();
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const ua='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36'; // ordinary browser request in local test only
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function user(label,flags={}){return (await db.query('insert into cham.users (name,email,password_hash,demo,guest,role) values($1,$2,$3,$4,$5,$6) returning id',[label,label+'@example.invalid','local-only',flags.demo??false,flags.guest??false,flags.role??'user'])).rows[0].id;}
async function person(uid,opts={}){
 const ctx=await browser.newContext({baseURL:base.origin,userAgent:ua,viewport:{width:1200,height:800},...opts});await ctx.addCookies([{name:'cham_l',value:'en',url:base.origin}]);
 if(uid){const token=randomBytes(32).toString('base64url');await db.query("insert into cham.sessions(id,user_id,expires_at) values($1,$2,now()+interval '1 hour')",[createHash('sha256').update(token).digest('hex'),uid]);await ctx.addCookies([{name:'cham_s',value:token,url:base.origin,httpOnly:true}]);}
 return ctx;
}
const aggregate=async id=>(await db.query('select views,qualified_engaged_views,engagement_since from cham.posts where id=$1',[id])).rows[0];
const n=async id=>(await aggregate(id)).qualified_engaged_views;
try{
 const author=await user('qa-view-author'),reader=await user('qa-view-reader'),demo=await user('qa-view-demo',{demo:true}),preview=await user('qa-view-preview',{demo:true,guest:true}),admin=await user('qa-view-admin',{role:'admin'});
 const p=(await db.query("insert into cham.posts(slug,kind,author_id,title,title_en,body,body_en,status,published_at,views) values('qa-view-article','guide',$1,'QA visible article','QA visible article','Local article text','Local article text','published',now(),901) returning id",[author])).rows[0].id;
 const fake=(await db.query("insert into cham.posts(slug,kind,author_id,title,title_en,body,body_en,status,published_at,views,demo) values('qa-view-demo-article','guide',$1,'QA demo article','QA demo article','Demo article','Demo article','published',now(),9999,true) returning id",[demo])).rows[0].id;
 const path='/bai/qa-view-article',api='/api/article-opening';
 const ctx=await person();
 // Ordinary GET, crawler and RSC prefetch must not write any metrics.
 for(const headers of [{},{'user-agent':'ExampleBot'},{RSC:'1','Next-Router-Prefetch':'1','Sec-Purpose':'prefetch'}]){
  assert.equal((await ctx.request.get(path,{headers})).status(),200);
 }
 const disabled=await person(null,{javaScriptEnabled:false});await (await disabled.newPage()).goto(path);await disabled.close();
 assert.equal(await n(p),0);assert.equal((await aggregate(p)).views,901);
 // Hidden and quick exit do not emit. Simulate visibility in this local browser context.
 await ctx.addInitScript(()=>{window.__qaVisible=false;Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.__qaVisible?'visible':'hidden'});});
 const page=await ctx.newPage();let posts=0;page.on('request',r=>{if(r.url().endsWith(api)&&r.method()==='POST')posts++;});
 await page.goto(path);await page.getByRole('heading',{name:'QA visible article'}).waitFor();await sleep(3700);assert.equal(posts,0);assert.equal(await n(p),0);
 const visible=()=>page.evaluate(()=>{window.__qaVisible=true;document.dispatchEvent(new Event('visibilitychange'));});
 await visible();await sleep(850);await page.goto('/hoi-dap');await sleep(2500);assert.equal(posts,0);assert.equal(await n(p),0);
 // Genuine visible ordinary opening reaches server after 3s and counts once.
 await page.goto(path);await visible();await page.waitForResponse(r=>r.url().endsWith(api)&&r.status()===204);
 assert.equal(await n(p),1);assert.equal(posts,1);
 await page.waitForFunction(id=>JSON.parse(localStorage.getItem('cham_article_reads_v1'))?.[id]?.sent===true,p);
 const clientToken=await page.evaluate(id=>JSON.parse(localStorage.getItem('cham_article_reads_v1'))[id].token,p);
 await page.reload();await visible();await sleep(3700);assert.equal(await n(p),1);assert.equal(posts,1);
 const request=(c,data,headers={})=>c.request.post(api,{data,headers:{origin:base.origin,'content-type':'application/json','sec-fetch-site':'same-origin',...headers}});
 // Same-token direct concurrent retries are atomically deduped; new direct token allowed once.
 await Promise.all(Array.from({length:8},()=>request(ctx,{postId:p,token:clientToken})));assert.equal(await n(p),1);
 const fresh=randomUUID();await Promise.all(Array.from({length:8},()=>request(ctx,{postId:p,token:fresh})));assert.equal(await n(p),2);
 for(const headers of [{origin:'https://outside.invalid'},{dnt:'1'},{'sec-gpc':'1'},{'sec-fetch-site':'cross-site'},{'sec-purpose':'prefetch'},{'user-agent':'ExampleBot'}])await request(ctx,{postId:p,token:randomUUID()},headers);
 assert.equal(await n(p),2);
 for(const uid of [author,demo,preview,admin]){
  const c=await person(uid),tab=await c.newPage();let attempts=0;tab.on('request',r=>{if(r.url().endsWith(api)&&r.method()==='POST')attempts++;});
  await tab.goto(path);await sleep(3400);assert.equal(attempts,0);
  await request(c,{postId:p,token:randomUUID()});assert.equal(await n(p),2);await c.close();
 }
 const opted=await person(null,{extraHTTPHeaders:{DNT:'1'}});await opted.addInitScript(()=>Object.defineProperty(navigator,'doNotTrack',{get:()=> '1'}));const o=await opted.newPage();let optedAttempts=0;o.on('request',r=>{if(r.url().endsWith(api)&&r.method()==='POST')optedAttempts++;});await o.goto(path);await sleep(3400);assert.equal(optedAttempts,0);await request(opted,{postId:p,token:randomUUID()},{dnt:'1'});assert.equal(await n(p),2);await opted.close();
 const r=await person(reader);await request(r,{postId:p,token:randomUUID()});assert.equal(await n(p),3);await r.close();
 // A real distinct reader's Helpful is visible; demo/author/admin and private saves do not inflate it.
 await db.query("insert into cham.reactions(post_id,user_id,kind) values($1,$2,'like'),($1,$3,'like'),($1,$4,'like'),($1,$5,'like'),($1,$2,'save')",[p,reader,demo,author,admin]);
 await page.goto(path);await page.getByRole('link',{name:'Helpful (1)',exact:true}).waitFor();
 const demoPage=await ctx.newPage();await demoPage.goto('/bai/qa-view-demo-article');await demoPage.getByText('Demo article, excluded from qualified opening metrics.').waitFor();
 await request(ctx,{postId:fake,token:randomUUID()});assert.equal(await n(fake),0);
 const rows=(await db.query('select * from cham.article_read_windows')).rows;assert.equal(rows.length,3);assert(rows.every(x=>Object.keys(x).sort().join(',')==='digest,expires_at,post_id'&&x.digest.length===64&&x.digest!==clientToken));
 assert.equal((await aggregate(p)).views,901);assert.equal((await aggregate(fake)).views,9999);assert((await aggregate(p)).engagement_since instanceof Date);
 await ctx.close();
 console.log('PASS GET/prefetch/crawler and JS-disabled unchanged; hidden & quick exit no event, real visible counts once, reload and concurrent dedup, cross-origin/DNT/GPC/bot and signed demo/preview/admin/author ignored; legacy and privacy preserved; demo labeled.');
}finally{await browser.close();await db.end();}
