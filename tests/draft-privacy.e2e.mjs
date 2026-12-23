// Run only against a disposable local CHẠM deployment with a disposable database.
// BASE=http://127.0.0.1:3137 DRAFT_TEST_DB=postgres://127.0.0.1:5457/cham_draft_test CHROME=... node tests/draft-privacy.e2e.mjs
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { chromium } from '@playwright/test';
const base=new URL(process.env.BASE || 'http://127.0.0.1:3137');
const database=new URL(process.env.DRAFT_TEST_DB || 'postgres://127.0.0.1:5457/cham_draft_test');
const local=u=>['localhost','127.0.0.1','[::1]'].includes(u.hostname);
assert(local(base) && local(database) && database.pathname==='/cham_draft_test', 'Use disposable local app and database only.');
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try {
 const ctx=await browser.newContext({baseURL:base.origin,locale:'en-US'});
 await ctx.addCookies([{name:'cham_l',value:'en',url:base.origin}]);
 const page=await ctx.newPage();page.setDefaultTimeout(30000);
 const nonce=randomBytes(4).toString('hex'),pw=randomBytes(12).toString('hex');
 const emailA=`qa-draft-a-${nonce}@cham.test`,emailB=`qa-draft-b-${nonce}@cham.test`;
 const titleA=`Private A ${nonce}`,titleB=`Private B ${nonce}`,legacy=`Legacy ${nonce}`;
 const go=async(path)=>page.goto(path,{waitUntil:'domcontentloaded'});
 const signup=async(email,label)=>{
  await go('/dang-ky?tiep=/viet/moi');
  await page.getByLabel('Full name').fill(label);
  await page.getByLabel('Phone number or email').fill(email);
  await page.getByLabel('Password',{exact:true}).fill(pw);
  await page.getByRole('checkbox').check();
  await page.getByRole('button',{name:'Create account',exact:true}).click();
  await page.waitForURL(u=>u.pathname==='/viet/moi');
 };
 const logout=async()=>{
  await go('/tai-khoan');await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await page.waitForURL(u=>u.pathname==='/dang-nhap');
 };
 const signin=async(email)=>{
  await go('/dang-nhap?tiep=/viet/moi');
  await page.getByLabel('Phone number or email').fill(email);
  await page.getByLabel('Password',{exact:true}).fill(pw);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.waitForURL(u=>u.pathname==='/viet/moi');
 };
 // Simulate old unscoped storage without using real or unrelated data.
 await go('/');await page.evaluate(legacy=>localStorage.setItem('cham_nhap:bai-moi',JSON.stringify({at:Date.now(),v:[['title',0,legacy]]})),legacy);
 await signup(emailA,'QA A '+nonce);
 const title=page.locator('input[name="title"]');
 assert.equal(await title.inputValue(),'');
 assert.equal(await page.getByRole('button',{name:'Restore',exact:true}).count(),0);
 await title.fill(titleA);
 await page.waitForFunction(value=>Object.entries(localStorage).some(([k,v])=>k.startsWith('cham_nhap:v2:')&&v.includes(value)),titleA);
 await logout();await signup(emailB,'QA B '+nonce);
 assert.equal(await title.inputValue(),'');
 assert.equal(await page.getByRole('button',{name:'Restore',exact:true}).count(),0);
 await title.fill(titleB);
 await page.waitForFunction(value=>Object.entries(localStorage).some(([k,v])=>k.startsWith('cham_nhap:v2:')&&v.includes(value)),titleB);
 await logout();await signin(emailA);
 await page.getByRole('button',{name:'Restore',exact:true}).click();assert.equal(await title.inputValue(),titleA);
 await logout();await signin(emailB);
 await page.getByRole('button',{name:'Restore',exact:true}).click();assert.equal(await title.inputValue(),titleB);
 const stored=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('cham_nhap:')));
 assert.equal(stored.filter(([k])=>k.startsWith('cham_nhap:v2:')).length,2);
 assert(stored.some(([k,v])=>k==='cham_nhap:bai-moi'&&v.includes(legacy)));
 await logout();
 await go('/viet/moi');await page.waitForURL(u=>u.pathname==='/dang-nhap');
 assert.equal(await page.locator('input[name="title"]').count(),0);
 console.log('PASS shared browser account switch, restore scoped drafts, preserve inactive legacy, signed-out editor redirect');
} finally {await browser.close();}
