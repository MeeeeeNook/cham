// Local-only real browser integration. Run against migrated/seeded cham_upload_qa.
// No live photo, account or external media. Browser routes hold each local upload
// so pending/failed state, Enter and actual Form.submit handler can be exercised.
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { Client } from 'pg';
import { chromium } from '@playwright/test';
const dbUrl = new URL(process.env.DATABASE_URL || 'http://invalid'), base = new URL(process.env.BASE || 'http://127.0.0.1:3144');
assert(['127.0.0.1','localhost','[::1]'].includes(dbUrl.hostname) && dbUrl.pathname === '/cham_upload_qa','Disposable local database only');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname),'Disposable local app only');
const db = new Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, headless:true, args:['--no-sandbox'] });
let user, shop;
const held = [];
const wait = ms => new Promise(r=>setTimeout(r,ms));
async function take() {
  for(let n=0;n<200;n++){if(held.length)return held.shift();await wait(50);}
  throw new Error('Upload was not received');
}
const release = (r, fail=false) => r(fail?'fail':'ok');
const token=randomBytes(32).toString('base64url');
const slug='qa-upload-guard-shop';
const count = async (table,column,id) => Number((await db.query(`select count(*) n from cham.${table} where ${column}=$1`,[id])).rows[0].n);
try {
  user=(await db.query("insert into cham.users(name,email,password_hash) values('QA upload guard','qa-upload-guard@cham.test','local-fixture-no-password') returning id")).rows[0].id;
  shop=(await db.query("insert into cham.workshops(slug,name,owner_id,craft,address,province,phone,status) values($1,'QA upload workshop',$2,'gom','Local fixture','Hà Nội','0900000000','approved') returning id",[slug,user])).rows[0].id;
  await db.query("insert into cham.workshop_members(workshop_id,user_id,role) values($1,$2,'owner')",[shop,user]);
  await db.query("insert into cham.sessions(id,user_id,expires_at) values($1,$2,now()+interval '1 hour')",[createHash('sha256').update(token).digest('hex'),user]);
  const ctx=await browser.newContext({baseURL:base.href,viewport:{width:390,height:844}});
  await ctx.addCookies([{name:'cham_s',value:token,url:base.href,httpOnly:true},{name:'cham_l',value:'vi',url:base.href}]);
  await ctx.route('**/api/anh',async route=>{
    if(route.request().method()!=='POST')return route.continue();
    const decision=await new Promise(resolve=>held.push(resolve));
    if(decision==='fail')await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'QA temporary upload error'})});
    else await route.continue();
  });
  const page=await ctx.newPage(), errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const go=async path=>{const r=await page.goto(path);assert.equal(r.status(),200);};
  // Generate a valid small QA-only image in the local browser, not external media.
  await go('/hoi-dap');
  const pic=Buffer.from((await page.evaluate(()=>{const c=document.createElement('canvas');c.width=12;c.height=12;const g=c.getContext('2d');g.fillStyle='#a6b9d0';g.fillRect(0,0,12,12);return c.toDataURL('image/png').split(',')[1]})),'base64');
  const file=name=>({name,mimeType:'image/png',buffer:pic});
  const submit = () => page.locator('button[name=go][value=draft]');
  async function forceSubmit() { await submit().evaluate(b=>{const f=b.form; f.requestSubmit(b); f.dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true,submitter:b}));}); }
  // Product batch + independent process-step photo in the same Form.
  await go(`/xuong/${slug}/san-pham/moi`);
  await page.locator('input[name=name]').fill('QA upload product');await page.locator('input[name=step_title]').first().fill('QA upload step');
  await page.locator('input[type=file]').first().setInputFiles([file('first.png'),file('second.png')]);const first=await take();
  await page.locator('.stepx input[type=file]').first().setInputFiles(file('step.png'));const step=await take();
  assert(await submit().isDisabled()); await page.getByText('Đang tải ảnh. Chờ ảnh tải xong rồi gửi biểu mẫu.',{exact:true}).waitFor();
  await page.locator('input[name=name]').press('Enter');await forceSubmit();await wait(150);assert.equal(await count('products','workshop_id',shop),0);
  release(step);await page.waitForFunction(()=>document.querySelector('input[name=step_image]')?.value?.length>0);
  assert(await submit().isDisabled());release(first);const second=await take();
  await page.waitForFunction(()=>document.querySelectorAll('input[name=images]').length===1);
  await forceSubmit();assert.equal(await count('products','workshop_id',shop),0);
  release(second,true);await page.getByRole('button',{name:'Thử lại ảnh này'}).waitFor();
  assert(await submit().isDisabled());await forceSubmit();assert.equal(await count('products','workshop_id',shop),0);
  await page.getByRole('button',{name:'Thử lại ảnh này'}).click();const retried=await take();assert(await submit().isDisabled());release(retried);
  await page.waitForFunction(()=>!document.querySelector('button[name=go][value=draft]').disabled);
  const ids=await page.locator('input[name=images]').evaluateAll(a=>a.map(i=>i.value)),stepId=await page.locator('input[name=step_image]').inputValue();
  assert.equal(ids.length,2);assert(ids.every(Boolean));assert(stepId);
  await submit().click(); await page.waitForURL(/\/xuong\/qa-upload-guard-shop\/san-pham\/[\da-f-]{36}$/);
  const p=(await db.query("select id,steps from cham.products where workshop_id=$1",[shop])).rows[0];
  assert.deepEqual((await db.query('select image_id from cham.product_images where product_id=$1 order by position',[p.id])).rows.map(r=>r.image_id),ids);
  assert.equal(p.steps[0].image,stepId); console.log('✓ multiple fields + batch upload, Enter and requestSubmit blocked, retry retained every ID in saved draft');
  // English editor: inline body photo and cover are independent sources in one Form.
  await ctx.addCookies([{name:'cham_l',value:'en',url:base.href}]);await go('/viet/moi');
  await page.locator('input[name=title]').fill('QA upload article');await page.locator('textarea[name=body]').fill('QA local draft content');
  await page.locator('.edt input[type=file]').first().setInputFiles(file('inline.png'));const inline=await take();
  await page.locator('input[type=file]').first().setInputFiles(file('cover.png'));const cover=await take();
  assert(await submit().isDisabled());await page.getByText('Uploading photos. Wait for them to finish before submitting.',{exact:true}).waitFor();
  await forceSubmit();assert.equal(await count('posts','author_id',user),0);
  await page.getByRole('tab',{name:'English'}).click();release(inline);
  await page.waitForFunction(()=>document.querySelector('textarea[name=body]').value.includes(']('));
  assert.equal(await page.locator('textarea[name=bodyEn]').inputValue(),'');assert(await submit().isDisabled());
  release(cover,true);await page.getByRole('button',{name:'Discard failed photo'}).waitFor();assert(await submit().isDisabled());
  await page.getByRole('button',{name:'Discard failed photo'}).click();await page.waitForFunction(()=>!document.querySelector('button[name=go][value=draft]').disabled);
  const body=await page.locator('textarea[name=body]').inputValue();assert.match(body,/\]\([a-f0-9-]{36}\)/);
  await submit().click();await page.waitForURL(/\/viet\/[\da-f-]{36}/);
  const article=(await db.query("select body,body_en,cover_id from cham.posts where author_id=$1",[user])).rows[0];
  assert.equal(article.body,body.trim());assert.equal(article.body_en,'');assert.equal(article.cover_id,null);
  console.log('✓ inline body photo inserted into original language after tab switch; failed cover explicitly discarded; no partial article');
  // Two separate Forms in a real passport page: receipt upload never disables claim.
  const demo=(await db.query("select p.code from cham.passports p join cham.workshops w on w.id=p.workshop_id where p.owner_id is null and p.status='active' and w.demo=true limit 1")).rows[0];
  assert(demo,'Seed an unowned local demonstration passport');
  await go('/p/'+demo.code);const claim=page.locator('form').filter({has:page.locator('input[name=claim]')}).locator('button:not([type=button])');assert(await claim.isEnabled());
  await page.getByRole('button',{name:'Lost the box or the code?'}).click();
  await page.locator('dialog[open] input[type=file]').setInputFiles(file('receipt.png'));const receipt=await take();
  assert(await claim.isEnabled());assert(await page.locator('dialog[open] form button:not([type=button])').last().isDisabled());
  release(receipt);await page.waitForFunction(()=>!document.querySelector('dialog[open] form button:not([type=button])').disabled);
  await page.getByRole('button',{name:'Close'}).click();
  console.log('✓ receipt upload blocked only its own Form, unrelated passport claim remains enabled');
  // Wizard final optional photo: blocked final submit and Back, then explicit discard.
  await go('/xuong/mo');
  await page.locator('input[name=name]').fill('QA wizard not submitted');await page.locator('select[name=craft]').selectOption('gom');await page.locator('input[name=phone]').fill('0900000001');
  await page.locator('.btns button.btn').click();
  await page.locator('select[name=province]').selectOption({label:'Hà Nội'});await page.locator('input[name=address]').fill('Local QA only');
  await page.locator('.btns button.btn').last().click();
  const final=page.getByRole('button',{name:'Send application'});
  await page.locator('input[type=file]').setInputFiles(file('wizard.png'));const wizard=await take();assert(await page.locator('.btns button:last-child').isDisabled());
  await page.locator('.btns button:last-child').evaluate(b=>{const f=b.form;f.requestSubmit(b);f.dispatchEvent(new SubmitEvent('submit',{bubbles:true,cancelable:true,submitter:b}));});
  assert.equal(await count('workshops','owner_id',user),1);
  release(wizard,true);await page.getByRole('button',{name:'Discard failed photo'}).click();await final.waitFor();assert(await final.isEnabled());assert.equal(await count('workshops','owner_id',user),1);
  console.log('✓ wizard final submit guarded through failure/discard');
  assert.deepEqual(errors,[]);await ctx.close();
} finally {
  for(const r of held)release(r,true);
  await browser.close();
  if(user)await db.query('delete from cham.posts where author_id=$1',[user]);
  if(shop)await db.query('delete from cham.products where workshop_id=$1',[shop]);
  if(shop)await db.query('delete from cham.workshops where id=$1',[shop]);
  if(user)await db.query('delete from cham.images where owner_id=$1',[user]);
  if(user)await db.query('delete from cham.users where id=$1',[user]);
  await db.end();
}
