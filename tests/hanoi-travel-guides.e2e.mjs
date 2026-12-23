// Disposable local seeded demo fixture only; no real interactions.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const base=process.env.BASE||'http://127.0.0.1:3145';assert(['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname));
const guides=JSON.parse(readFileSync('docs/demo-guides/hanoi-travel.json','utf8'));
const profiles=JSON.parse(readFileSync('docs/villages/verified-hanoi-heritage-villages.json','utf8'));
assert.equal(guides.length,3);assert.equal(profiles.length,2);
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try {
 for(const [lang,viewport] of [['vi',{width:390,height:844}],['en',{width:1440,height:900}]]){
  const ctx=await browser.newContext({baseURL:base,viewport});await ctx.addCookies([{name:'cham_l',value:lang,url:base}]);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));const i=lang==='vi'?0:1;
  await p.goto('/lang-nghe?vung=hanoi');
  for(const v of profiles)await p.locator(`main a[href="/lang-nghe/${v.slug}"]`).first().waitFor();
  for(const g of guides){
   await p.goto('/kham-pha?loai=travel&q='+encodeURIComponent(g.title[i]));await p.locator(`a.ac[href="/bai/${g.slug}"]`).waitFor();
   const r=await p.goto('/bai/'+g.slug);assert.equal(r.status(),200);
   assert.equal(await p.locator('article h1').innerText(),g.title[i]);
   const body=await p.locator('article').innerText();
   assert(body.includes(i?'[Illustrative CHẠM editorial post]':'[Bài biên tập minh họa của CHẠM]'));
   assert(body.includes(i?'The cover is an AI-generated illustration, not a photograph of the actual location.':'Ảnh bìa là minh họa AI, không phải ảnh chụp địa điểm thực tế.'));
   assert((await p.locator('article .au').innerText()).includes('CHẠM (Demo)'));
   const cover=p.locator('article .cv img');await cover.waitFor();await p.waitForFunction(()=>{const x=document.querySelector('article .cv img');return x.complete&&x.naturalWidth===900&&x.naturalHeight===900});
   const src=await cover.getAttribute('src');assert(src.startsWith('/anh/'));assert.deepEqual(Buffer.from(await (await ctx.request.get(src)).body()),readFileSync(`public/mau/demo-guides/${g.slug}.jpg`));
   const to=p.locator(`article a[href="/lang-nghe/${g.village}"]`);await to.waitFor();assert.equal(await p.locator('#binh-luan ul.cm li').count(),0);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(process.env.HANOI_SHOTS){mkdirSync(process.env.HANOI_SHOTS,{recursive:true});await cover.screenshot({path:`${process.env.HANOI_SHOTS}/${lang}-${g.slug}.png`});}
   await to.click();await p.waitForURL(u=>u.pathname==='/lang-nghe/'+g.village);
   const v=profiles.find(v=>v.slug===g.village);
   if(v){
    await p.getByRole('heading',{name:i?v.name:'Làng '+v.name,exact:true}).first().waitFor();
    assert((await p.locator('main').innerText()).includes(v.ward));
    assert.equal(await p.locator('main .sgrid .sc').count(),0,'No fictitious workshop attached to factual profile');
    assert.equal(await p.locator('.vhead .im img').count(),0,'Do not use cropped AI guide cover as factual village hero');
    assert.equal(await p.getByRole('heading',{name:i?'Plan your visit':'Lên kế hoạch đi thăm'}).count(),0,'No invented map/visit plan');
   }
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  assert.deepEqual(errors,[]);await ctx.close();console.log(`PASS ${lang}: 3 searchable guides, exact cover bytes, AI/editorial disclosure, correct village links and new source-only profiles without invented workshops or map plans`);
 }
}finally{await browser.close()}
