// Disposable local fixture only; no interactions, no public traffic.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const base=process.env.BASE || 'http://127.0.0.1:3133';assert.equal(new URL(base).hostname,'127.0.0.1');
const guides=JSON.parse(readFileSync('docs/demo-guides/south.json','utf8'));assert.equal(guides.length,3);
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try {
  for(const [lang,vp] of [['vi',{width:390,height:844}],['en',{width:1440,height:900}]]){
    const ctx=await b.newContext({baseURL:base,viewport:vp});await ctx.addCookies([{name:'cham_l',value:lang,url:base}]);const p=await ctx.newPage();const err=[];p.on('pageerror',e=>err.push(String(e)));
    const i=lang==='vi'?0:1;
    for(const g of guides){
      await p.goto('/kham-pha?loai=travel&q='+encodeURIComponent(g.title[i]));
      await p.locator(`a.ac[href="/bai/${g.slug}"]`).waitFor();
      const r=await p.goto(`/bai/${g.slug}`);assert.equal(r.status(),200);
      assert.equal(await p.locator('article h1').innerText(),g.title[i]);
      assert((await p.locator('article').innerText()).includes(lang==='vi'?'[Bài biên tập minh họa của CHẠM]':'[Illustrative CHẠM editorial post]'));
      assert((await p.locator('article .au').innerText()).includes('CHẠM (Demo)'));
      const img=p.locator('article .cv img');await img.waitFor();await p.waitForFunction(()=>{const x=document.querySelector('article .cv img');return x.complete&&x.naturalWidth===900&&x.naturalHeight===900});
      const src=await img.getAttribute('src');assert(src.startsWith('/anh/'));assert.deepEqual(Buffer.from(await (await ctx.request.get(src)).body()),readFileSync(`public/mau/demo-guides/${g.slug}.jpg`));
      await p.locator(`article a[href="/lang-nghe/${g.village}"]`).waitFor();
      assert.equal(await p.locator('#binh-luan ul.cm li').count(),0);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      if(process.env.SOUTH_SHOTS){mkdirSync(process.env.SOUTH_SHOTS,{recursive:true});await img.screenshot({path:`${process.env.SOUTH_SHOTS}/${lang}-${g.slug}.jpg`});}
    }
    assert.deepEqual(err,[]);await ctx.close();console.log(`PASS ${lang}: 3 south travel guide pages searchable, correct images and village links, editorial labels, no interactions or horizontal overflow`);
  }
}finally{await b.close()}
