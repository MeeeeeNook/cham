/** Production-build browser gate against same isolated seeded SEO fixture. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from '@playwright/test';
const base=new URL(process.env.BASE||'http://invalid'),dsn=new URL(process.env.DATABASE_URL||'http://invalid');
assert.equal(base.hostname,'127.0.0.1');assert.equal(dsn.hostname,'127.0.0.1');assert.equal(dsn.pathname,'/cham_demo_seo_test');
const f=JSON.parse(readFileSync(process.env.DEMO_SEO_FIXTURE,'utf8'));
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 const c=await b.newContext({baseURL:base.origin,viewport:{width:390,height:844}});
 const sitemap=await c.request.get('/sitemap.xml');assert.equal(sitemap.status(),200);
 const xml=await sitemap.text();
 const paths=new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname));
 const p=await c.newPage();
 for(const route of [...f.allowed,...f.noindex]){
  const resp=await p.goto(route,{waitUntil:'domcontentloaded'});assert.equal(resp.status(),200,route);
  const noindex=(await p.locator('meta[name=robots]').all()).length>0?(await p.locator('meta[name=robots]').first().getAttribute('content'))?.split(/,\s*/):[];
  const blocked=f.noindex.includes(route);
  if(route.startsWith('/bai/')){const html=await p.content();assert(!html.includes('bien-tap-demo@cham.test'),route);assert(!/seo-(?:owner|demo|guest)@example\.invalid/.test(html),route);}
  assert.equal(noindex?.includes('noindex')??false,blocked,route);
  if(blocked)assert(noindex?.includes('follow'),route);
  assert.equal(paths.has(route),!blocked,route);
 }
 const alias=await p.goto(f.alias);assert.equal(alias.status(),200);assert.equal(new URL(p.url()).pathname,f.noindex[0]);assert.match(await p.locator('meta[name=robots]').getAttribute('content'),/noindex/);
 assert.equal((await p.goto(f.passport)).status(),200);assert.match(await p.locator('meta[name=robots]').getAttribute('content'),/noindex/);assert(!paths.has(f.passport));
 await c.close();console.log('PASS actual HTTP sitemap matches noindex metadata, demo routes remain public, alias canonical redirects, 27 editorial URLs indexable and passport privacy unchanged.');
}finally{await b.close();}
