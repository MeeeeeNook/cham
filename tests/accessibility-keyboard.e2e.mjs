/** Disposable local fixture only; never a live site. */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { Client } from 'pg';
import { chromium } from '@playwright/test';
const base = new URL(process.env.BASE || 'http://127.0.0.1:3172');
const dsn = new URL(process.env.DATABASE_URL || 'http://invalid');
assert.equal(base.hostname,'127.0.0.1'); assert.equal(dsn.hostname,'127.0.0.1'); assert.equal(dsn.pathname,'/cham_a11y_test');
const db = new Client({connectionString:process.env.DATABASE_URL}); await db.connect();
const browser = await chromium.launch({executablePath:process.env.CHROME||undefined});
const email='local-a11y-'+randomBytes(6).toString('hex')+'@example.invalid';
const user=(await db.query('insert into cham.users(name,email,password_hash,role) values($1,$2,$3,$4) returning id',['Local QA',email,'fixture-only','user'])).rows[0].id;
const token=randomBytes(32).toString('base64url');
await db.query("insert into cham.sessions(id,user_id,expires_at) values($1,$2,now()+interval '1 hour')",[createHash('sha256').update(token).digest('hex'),user]);
const focused=(p,selector)=>p.waitForFunction(sel=>document.activeElement?.matches(sel),selector);
const outline=async(p,selector)=>assert.equal(await p.locator(selector).evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
try {
 for(const [width,height,lang] of [[1440,900,'en'],[390,844,'vi']]){
  const en=lang==='en',t=(vi,eng)=>en?eng:vi;
  const ctx=await browser.newContext({baseURL:base.origin,viewport:{width,height},locale:en?'en-US':'vi-VN'});
  await ctx.addCookies([{name:'cham_l',value:lang,url:base.origin}]);
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  const p=await ctx.newPage();p.setDefaultTimeout(30000);
  await p.goto('/quet',{waitUntil:'domcontentloaded'});
  await p.keyboard.press('Tab'); await focused(p,'.skip-link');
  assert.equal(await p.locator('.skip-link').textContent(),t('Bỏ qua đầu trang, đến nội dung','Skip to main content'));
  assert((await p.locator('.skip-link').boundingBox()).width>100);
  await p.keyboard.press('Enter');await focused(p,'#cham-main-content');
  const start=p.getByRole('button',{name:t('Xem','Open'),exact:true});
  await start.focus();await p.keyboard.press('Tab');await focused(p,'.scn input[type=file]');await outline(p,'.scn label:has(input[type=file])');
  const menu=p.locator('.tbar .lang-pop summary');await menu.focus();await p.keyboard.press('Enter');
  await p.keyboard.press('Tab');await focused(p,'.tbar .lang-pop button');await p.keyboard.press('Escape');await focused(p,'.tbar .lang-pop summary');
  assert.equal(await p.locator('.tbar .lang-pop').evaluate(e=>e.open),false);
  await p.goto('/san-pham/dot-demo-soi-may-cao-1',{waitUntil:'domcontentloaded'});
  const trigger=p.getByRole('button',{name:t('Hỏi xưởng về món này','Ask about this piece'),exact:true});await trigger.focus();await p.keyboard.press('Enter');
  const dialog=p.getByRole('dialog',{name:t('Hỏi xưởng','Ask the workshop'),exact:true});await dialog.waitFor();await focused(p,'dialog[open] h2');
  const snapshot=await dialog.ariaSnapshot();assert(snapshot.includes(t('Hỏi xưởng','Ask the workshop')));
  await p.keyboard.press('Tab');await focused(p,'dialog[open] button[aria-label]');
  // Empty question is a validation failure; no inquiry created.
  const initial=await db.query('select count(*)::int as n from cham.inquiries');
  await dialog.getByRole('button',{name:t('Gửi cho xưởng','Send'),exact:true}).focus();await p.keyboard.press('Enter');
  await dialog.locator('.msg.err').waitFor();await focused(p,'dialog[open] [aria-live="polite"][tabindex="-1"]');
  assert.equal((await db.query('select count(*)::int as n from cham.inquiries')).rows[0].n,initial.rows[0].n);
  await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert(await trigger.evaluate(e=>document.activeElement===e));
  // Synthetic session only; wizard is navigated without ever submitting.
  await ctx.addCookies([{name:'cham_s',value:token,url:base.origin,httpOnly:true}]);
  await p.goto('/xuong/mo',{waitUntil:'domcontentloaded'});
  const next=p.locator('.btns button:last-child');
  await next.focus();await p.keyboard.press('Enter');await focused(p,'input[name=name]');
  await p.locator('input[name=name]').fill('Local QA workshop');
  await p.locator('select[name=craft]').selectOption({index:1});
  await p.locator('input[name=phone]').fill('0900000000');await next.focus();await p.keyboard.press('Enter');
  await focused(p,'.wz-step:not([hidden]) h2');assert.equal(await p.locator('.wz-step:not([hidden]) h2').textContent(),t('Xưởng ở đâu?','Where is it?'));
  await p.keyboard.press('Tab');await focused(p,'select[name=village]');
  await p.locator('select[name=province]').selectOption({index:1});await p.locator('input[name=address]').fill('Local QA address');
  await next.focus();await p.keyboard.press('Enter');await focused(p,'.wz-step:not([hidden]) h2');
  await p.keyboard.press('Tab');await focused(p,'.wz-step:not([hidden]) input[type=file]');await outline(p,'.wz-step:not([hidden]) .pics .add');
  assert((await p.locator('.wz-step:not([hidden]) input[type=file]').getAttribute('aria-label')).includes(t('Ảnh xưởng','Workshop photo')));
  await p.locator('.btns button:first-child').focus();await p.keyboard.press('Enter');await focused(p,'.wz-step:not([hidden]) h2');
  assert.equal(await p.locator('.wz-step:not([hidden]) h2').textContent(),t('Xưởng ở đâu?','Where is it?'));
  await ctx.close();console.log('PASS',width,lang,'skip, file visible focus, menu Escape, named dialog AX, focus return, empty form error, wizard validation and step focus');
 }
} finally {await browser.close();await db.query('delete from cham.sessions where user_id=$1',[user]);await db.query('delete from cham.users where id=$1',[user]);await db.end();}
