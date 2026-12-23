// Local-only fresh demo server: BASE=http://127.0.0.1:3128 CHROME=... node tests/demo-community.e2e.mjs
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
const base = process.env.BASE || 'http://127.0.0.1:3128';
assert.equal(new URL(base).hostname,'127.0.0.1');
const rows=JSON.parse(readFileSync('docs/demo-community/posts.json','utf8'));
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try {
  for (const [lang,viewport] of [['vi',{width:1366,height:900}],['en',{width:390,height:844}]]) {
    const ctx=await browser.newContext({baseURL:base,viewport});
    await ctx.addCookies([{name:'cham_l',value:lang,url:base}]);
    const page=await ctx.newPage();
    const errors=[]; page.on('pageerror',e=>errors.push(String(e)));
    await page.goto('/kham-pha?loai=community&do_dai=short');
    for (const row of rows.filter(r=>r.kind==='community')) {
      const link=page.locator('a.ac').filter({has:page.locator(`h3:text-is(${JSON.stringify(row[lang==='vi'?'titleVi':'titleEn'])})`)});
      await link.waitFor();
      assert.equal(await link.getAttribute('href'), '/bai/'+row.slug);
      assert((await link.innerText()).includes('CHẠM (Demo)'));
      assert.equal(await link.locator('.im img').count(),0);
    }
    if(process.env.SHOTS){mkdirSync(process.env.SHOTS,{recursive:true});await page.screenshot({path:`${process.env.SHOTS}/community-${lang}.png`,fullPage:true});}
    const guide=rows[5];
    await page.goto('/kham-pha?loai=guide&do_dai=medium&q='+encodeURIComponent(guide[lang==='vi'?'titleVi':'titleEn']));
    await page.locator(`a.ac[href="/bai/${guide.slug}"]`).waitFor();
    for(const row of rows) {
      await page.goto('/bai/'+row.slug);
      assert.equal(await page.locator('article h1').innerText(),row[lang==='vi'?'titleVi':'titleEn']);
      assert((await page.locator('article').innerText()).includes(lang==='vi'?'[Bài biên tập minh họa của CHẠM]':'[Illustrative CHẠM editorial post]'));
      assert((await page.locator('article .au').innerText()).includes('CHẠM (Demo)'));
      assert.equal(await page.locator('#binh-luan ul.cm li').count(),0);
      assert.equal(await page.locator('article .cv').count(),0);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
    }
    if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/buyer-guide-${lang}.png`,fullPage:true});
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log(`PASS ${lang}: all six article pages; author and disclosure; community short and guide medium filters; no artificial comments; neutral image fallback; no page errors or overflow`);
  }
} finally {await browser.close();}
