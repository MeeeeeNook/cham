// Local disposable DB and separate browser profiles only.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
import pg from 'pg';
const base = new URL(process.env.BASE ?? 'http://127.0.0.1:3117');
const database = new URL(process.env.COLLECTIONS_TEST_DB ?? 'postgres://127.0.0.1:5457/cham_collection_test');
const local = u => ['127.0.0.1','localhost','[::1]'].includes(u.hostname);
assert(local(base)&&local(database)&&database.pathname==='/cham_collection_test','Only the disposable local test app and cham_collection_test DB are allowed.');
const c=new pg.Client({connectionString:database.href});await c.connect();
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const shot=process.env.SHOTS; if(shot)mkdirSync(shot,{recursive:true});
const nonce=randomBytes(4).toString('hex'), pw=randomBytes(12).toString('hex');
const emailA=`qa-collections-a-${nonce}@cham.test`,emailB=`qa-collections-b-${nonce}@cham.test`;
const nameA=`QA Collection Owner ${nonce}`, nameB=`QA Collection Guest ${nonce}`, title=`Ceramics and craft ${nonce}`, newTitle=`Travel gifts ${nonce}`;
const step=s=>console.log('✓',s);
const go=async(p,path)=>p.goto(path,{waitUntil:'domcontentloaded',timeout:90000});
const text=async p=>p.locator('main').innerText();
const scene=async(label,mobile=false,locale='en')=>{
 const ctx=await browser.newContext({...(mobile?{...devices['iPhone 13'],defaultBrowserType:undefined}:{viewport:{width:1366,height:900}}),baseURL:base.origin,locale:locale==='vi'?'vi-VN':'en-US'});
 await ctx.addCookies([{name:'cham_l',value:locale,url:base.origin}]);const p=await ctx.newPage();p.setDefaultTimeout(60000);
 return {ctx,p,shot:async name=>{const w=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(w[0]<=w[1]+1,`Overflow ${w} on ${label}`);if(shot)await p.screenshot({path:shot+'/'+name+'.png',fullPage:true});}};
};
const signup=async(p,name,email)=>{
 await go(p,'/dang-ky?tiep=/yeu-thich');await p.getByLabel('Full name').fill(name);await p.getByLabel('Phone number or email').fill(email);await p.getByLabel('Password',{exact:true}).fill(pw);await p.getByRole('checkbox').check();await p.getByRole('button',{name:'Create account',exact:true}).click();await p.waitForURL(u=>u.pathname==='/yeu-thich',{waitUntil:'domcontentloaded',timeout:90000});
};
const click=async(p,name)=>p.getByRole('button',{name,exact:true}).click();
const detail=async(p,summary)=>p.locator('summary').filter({hasText:summary}).click();
const share=async p=>{await p.getByRole('checkbox',{name:'I agree that anyone with the link can view this collection.'}).check();await click(p,'Create sharing link');await p.getByRole('textbox',{name:'Sharing link'}).waitFor();return p.getByRole('textbox',{name:'Sharing link'}).inputValue();};
try{
 const a=await scene('owner',true), b=await scene('other owner'), g=await scene('anonymous',true);
 const product=(await c.query("select p.id,p.slug,p.name_en,p.name from cham.products p join cham.workshops w on w.id=p.workshop_id where p.status='active' and w.status='approved' and w.demo and p.slug is not null order by p.slug limit 1")).rows[0];assert(product);
 await signup(a.p,nameA,emailA);await signup(b.p,nameB,emailB);
 await go(a.p,'/tu-do');await a.p.getByRole('heading',{name:'Collection',exact:true}).waitFor();await a.p.getByText('Your collection is empty',{exact:true}).waitFor();
 await a.p.getByRole('link',{name:/^Saved lists/}).waitFor();assert.equal(await a.p.locator('main a[href="/yeu-thich"]').count(),1);await a.shot('00-owned-with-saved-lists-mobile');
 await a.p.getByRole('link',{name:/^Saved lists/}).click();await a.p.waitForURL(u=>u.pathname==='/yeu-thich',{waitUntil:'domcontentloaded'});await a.p.getByRole('heading',{name:'Collections',exact:true}).waitFor();step('owned passport tab retains meaning; saved lists link opens favorites');

 const aId=(await c.query('select id from cham.users where email=$1',[emailA])).rows[0].id;
 await go(a.p,'/san-pham/'+product.slug);await click(a.p,'Save');await a.p.getByRole('button',{name:'Saved',exact:true}).waitFor();
 await go(a.p,'/yeu-thich');await a.p.getByRole('heading',{name:'Collections',exact:true}).waitFor();await detail(a.p,'Create a collection');await a.p.getByLabel('Collection name').fill(title);await click(a.p,'Create collection');
 await a.p.waitForURL(u=>u.pathname.startsWith('/yeu-thich/bo-suu-tap/'),{waitUntil:'domcontentloaded',timeout:90000});
 const path=new URL(a.p.url()).pathname,id=path.split('/').at(-1);
 const row=async()=> (await c.query('select name,share_token,user_id from cham.collections where id=$1',[id])).rows[0];
 assert.equal((await row()).share_token,null);assert.equal((await row()).user_id,aId);
 assert.equal((await go(b.p,path)).status(),404);
 assert(!await b.p.getByText(title,{exact:true}).count());
 await go(g.p,path);await g.p.waitForURL(u=>u.pathname==='/dang-nhap',{waitUntil:'domcontentloaded'});assert(!await g.p.getByText(title,{exact:true}).count());
 await a.p.getByRole('combobox',{name:'Choose a piece'}).selectOption(product.id);await click(a.p,'Add to collection');
 await a.p.getByRole('button',{name:new RegExp('^Remove .* from collection$')}).waitFor();assert.equal((await c.query('select count(*)::int n from cham.collection_items where collection_id=$1',[id])).rows[0].n,1);await a.shot('01-private-mobile');step('create, private scope, favorite added');
 await detail(a.p,'Rename collection');await a.p.getByLabel('Collection name').fill(newTitle);
 const requestPromise=a.p.waitForRequest(req=>req.method()==='POST'&&req.headers()['next-action']&&new URL(req.url()).pathname===path);
 await click(a.p,'Save name');const request=await requestPromise;await a.p.getByRole('heading',{name:newTitle,exact:true}).waitFor();assert.equal((await row()).name,newTitle);
 // Replay a real server-action POST from a second account and a guest with a different name.
 // This is deliberately restricted to the disposable fixture and verifies server-side authorization, not UI hiding.
 const actionBody=request.postDataBuffer().toString('utf8');assert.ok(actionBody.includes(newTitle));
 const tampered=Buffer.from(actionBody.replace(newTitle,'Unauthorized rename'));
 const actionHeaders=request.headers();const replayHeaders=Object.fromEntries(Object.entries(actionHeaders).filter(([k])=>['next-action','next-router-state-tree','content-type','accept','origin','referer'].includes(k)));
 for(const ctx of [b.ctx,g.ctx]){await ctx.request.post(request.url(),{headers:replayHeaders,data:tampered,failOnStatusCode:false});assert.equal((await row()).name,newTitle);}
 step('forged owner action from other account and guest denied');
 await click(a.p,'Create sharing link');await a.p.getByText('Confirm that anyone with the link can view this collection.',{exact:true}).waitFor();assert.equal((await row()).share_token,null);
 const link=await share(a.p), token=new URL(link).pathname.split('/').at(-1);assert.match(token,/^[A-Za-z0-9_-]{43}$/);assert.equal((await row()).share_token,token);
 const sharedPath=new URL(link).pathname;
 const r=await go(g.p,sharedPath);assert.equal(r.status(),200);assert.match(r.headers()['cache-control']||'',/no-store|no-cache|private/i);assert.match(await g.p.locator('meta[name=robots]').getAttribute('content'),/noindex/);
 await g.p.getByRole('heading',{name:newTitle,exact:true}).waitFor();await g.p.getByRole('heading',{name:product.name_en||product.name,exact:true}).waitFor();
 assert.ok((await text(g.p)).includes('· Demo'));
 const visible=await text(g.p);assert(!visible.includes(nameA)&&!visible.includes(emailA)&&!visible.includes(id));
 const html=await r.text();for(const privateValue of [nameA,emailA,aId,id])assert(!html.includes(privateValue),`Private owner field leaked in public HTML: ${privateValue}`);
assert.equal(await g.p.getByRole('button',{name:'Turn off sharing'}).count(),0);await g.shot('02-shared-mobile');
 assert.equal((await go(b.p,sharedPath)).status(),200);await b.shot('03-shared-desktop');step('explicit share consent, guest and second account read-only, no owner info');
 // Changing catalog availability must hide a saved piece publicly; no private item metadata displayed.
 await c.query("update cham.products set status='archived' where id=$1",[product.id]);try{const hidden=await go(g.p,sharedPath);assert(await g.p.getByText('No available pieces yet',{exact:true}).isVisible());assert(!(await hidden.text()).includes(product.slug));}finally{await c.query("update cham.products set status='active' where id=$1",[product.id]);}
 const wid=(await c.query("select workshop_id from cham.products where id=$1",[product.id])).rows[0].workshop_id;
 await c.query("update cham.workshops set status='suspended' where id=$1",[wid]);try{const hidden=await go(g.p,sharedPath);assert(await g.p.getByText('No available pieces yet',{exact:true}).isVisible());assert(!(await hidden.text()).includes(product.slug));}finally{await c.query("update cham.workshops set status='approved' where id=$1",[wid]);}
 await c.query("update cham.users set locked=true where id=$1",[aId]);try{assert.equal((await go(g.p,sharedPath)).status(),404);}finally{await c.query("update cham.users set locked=false where id=$1",[aId]);}
 step('archived product, suspended workshop and locked collection owner blocked on fresh public request');

 await click(a.p,'Turn off sharing');await a.p.getByRole('button',{name:'Create sharing link',exact:true}).waitFor();assert.equal((await row()).share_token,null);assert.equal((await go(g.p,sharedPath)).status(),404);
 const nextLink=await share(a.p),nextPath=new URL(nextLink).pathname;assert.notEqual(nextPath,sharedPath);assert.equal((await go(g.p,sharedPath)).status(),404);assert.equal((await go(g.p,nextPath)).status(),200);step('revocation immediate, new token, unavailable piece hidden');
 await a.p.getByRole('button',{name:new RegExp('^Remove .* from collection$')}).click();await a.p.getByText('No pieces yet',{exact:true}).waitFor();assert.equal((await c.query('select count(*)::int n from cham.collection_items where collection_id=$1',[id])).rows[0].n,0);
 assert.equal((await c.query('select count(*)::int n from cham.favorites where user_id=$1 and product_id=$2',[aId,product.id])).rows[0].n,1);
 // UI language switch via normal saved cookie/reload (no mutation); list must preserve state.
 await a.ctx.addCookies([{name:'cham_l',value:'vi',url:base.origin}]);await a.p.reload({waitUntil:'domcontentloaded'});await a.p.getByText('Chia sẻ bộ sưu tập',{exact:true}).waitFor();await a.shot('04-owner-vi-mobile');
 await go(a.p,'/tu-do');await a.p.getByRole('heading',{name:'Tủ đồ',exact:true}).waitFor();await a.p.getByRole('link',{name:/^Bộ sưu tập đã lưu/}).waitFor();await a.shot('05-owned-vi-mobile');await go(a.p,path);

 await a.ctx.addCookies([{name:'cham_l',value:'en',url:base.origin}]);await a.p.reload({waitUntil:'domcontentloaded'});await detail(a.p,'Delete collection');await a.p.getByRole('checkbox',{name:'I want to delete this collection.'}).check();await click(a.p,'Delete collection');
 await a.p.waitForURL(u=>u.pathname==='/yeu-thich',{waitUntil:'domcontentloaded',timeout:90000});assert.equal(await row(),undefined);assert.equal((await go(g.p,nextPath)).status(),404);assert.equal((await c.query('select count(*)::int n from cham.favorites where user_id=$1 and product_id=$2',[aId,product.id])).rows[0].n,1);step('remove item, Vietnamese UI, delete collection preserves original favorite and revokes link');
} finally {await browser.close();await c.end();}
