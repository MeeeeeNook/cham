// Explicitly local, disposable DB only. Exercises real browser sign-in + article interaction.
import assert from 'node:assert/strict';
import { randomBytes, scryptSync } from 'node:crypto';
import { chromium, devices } from '@playwright/test';
import pg from 'pg';
const base = new URL(process.env.BASE ?? 'http://127.0.0.1:3113');
const database = new URL(process.env.DEMO_GUIDES_SMOKE_DB ?? 'postgres://127.0.0.1:5453/cham_demo_smoke');
const loopback = u => ['127.0.0.1','localhost','[::1]'].includes(u.hostname);
assert(loopback(base) && loopback(database) && database.pathname === '/cham_demo_smoke', 'Only the disposable local cham_demo_smoke database is allowed.');
const slug = process.env.DEMO_GUIDE_SLUG || 'hue-sinh-thanh-tien';
const client = new pg.Client({ connectionString: database.href });
await client.connect();
let browser;
try {
  const p = (await client.query('select p.id, p.title, p.title_en, p.body, p.body_en, u.name from cham.posts p join cham.users u on u.id=p.author_id where p.slug=$1 and p.demo and p.status=$2 and u.demo and u.locked and u.email=$3', [slug, 'published', 'bien-tap-demo@cham.test'])).rows[0];
  assert(p, 'Imported demo guide must exist before the smoke test.');
  const previousLikes = (await client.query("select count(*)::int n from cham.reactions where post_id=$1 and kind='like'",[p.id])).rows[0].n;
  const nonce = randomBytes(6).toString('hex'), pw = randomBytes(18).toString('hex'), salt = randomBytes(16);
  const hash = 'scrypt$' + salt.toString('base64') + '$' + scryptSync(pw,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024}).toString('base64');
  const email = `qa-buyer-${nonce}@cham.test`, name = `QA Demo Buyer ${nonce}`;
  const { id } = (await client.query('insert into cham.users (name,email,password_hash,demo) values ($1,$2,$3,true) returning id',[name,email,hash])).rows[0];
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const ctx = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, baseURL: base.origin, locale: 'en-US' });
  await ctx.addCookies([{ name: 'cham_l', value: 'en', url: base.origin }]);
  const page = await ctx.newPage(); page.setDefaultTimeout(60000);
  const route = '/bai/' + slug;
  assert.equal((await page.goto(route)).status(),200);
  await page.getByRole('heading',{name:p.title_en,exact:true}).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await page.getByText('CHẠM (Demo)',{exact:true}).first().isVisible(),true);
  await page.getByRole('link',{name:/^Helpful(?: \(\d+\))?$/}).click();
  await page.waitForURL(u=>u.pathname==='/dang-nhap',{waitUntil:'domcontentloaded',timeout:60000});
  await page.getByLabel(/phone|email/i).fill(email); await page.getByLabel('Password',{exact:true}).fill(pw);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.waitForURL(u=>u.pathname===route,{waitUntil:'domcontentloaded',timeout:60000});
  await page.getByRole('button',{name:/^Helpful(?: \(\d+\))?$/}).click(); await page.getByRole('button',{name:`Helpful (${previousLikes + 1})`,exact:true}).waitFor();
  await page.getByRole('button',{name:'Save for later',exact:true}).click(); await page.getByRole('button',{name:'Saved',exact:true}).waitFor();
  const note = `QA smoke only (${nonce}), synthetic local fixture; not a buyer review.`;
  await page.getByLabel('Write a comment').fill(note); await page.getByRole('button',{name:'Post',exact:true}).click();
  await page.getByText(note,{exact:true}).waitFor();
  const reactions = (await client.query('select kind from cham.reactions where user_id=$1 and post_id=$2 order by kind',[id,p.id])).rows.map(r=>r.kind);
  assert.deepEqual(reactions,['like','save']);
  assert.equal((await client.query('select count(*)::int n from cham.comments where user_id=$1 and post_id=$2 and body=$3',[id,p.id,note])).rows[0].n,1);
  const widths=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]); assert.ok(widths[0]<=widths[1]+1,`Mobile overflow ${widths}`);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS});
  // English -> Vietnamese via cookie then page reload, no other user states changed.
  await ctx.addCookies([{name:'cham_l',value:'vi',url:base.origin}]); await page.reload(); await page.getByRole('heading',{name:p.title,exact:true}).waitFor();
  console.log('✓ local synthetic buyer sign-in, English/Vietnamese article, like/save/comment, mobile layout and DB receipts');
} finally { await browser?.close(); await client.end(); }
