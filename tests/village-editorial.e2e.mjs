import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const BASE=process.env.BASE;
assert.equal(new URL(BASE).hostname,'127.0.0.1');
const expected=JSON.parse(readFileSync(new URL('../docs/villages/editorial-photo-attribution.json',import.meta.url)));
const browser=await chromium.launch({executablePath:process.env.CHROME, headless:true,args:['--no-sandbox']});
try {
 for(const [lang,width,height] of [['vi',390,844],['en',1440,900]]){
 const ctx=await browser.newContext({baseURL:BASE,viewport:{width,height}});
 await ctx.addCookies([{name:'cham_l',value:lang,url:BASE}]); const page=await ctx.newPage();
 for(const [slug,item] of Object.entries(expected)){
 assert.equal((await page.goto('/lang-nghe/'+slug)).status(),200);
 const photo=page.locator('.village-editorial');
 assert.equal(await photo.count(),1);
 await photo.getByRole('img',{name:item.caption[lang==='vi'?0:1]}).waitFor();
 await page.waitForFunction(()=>{const i=document.querySelector('.village-editorial img');return i.complete&&i.naturalWidth>0});
 assert.equal(await photo.locator('figcaption strong').textContent(),item.caption[lang==='vi'?0:1]);
 assert.ok((await photo.locator('figcaption').textContent()).includes(item.artist));
 assert.equal(await photo.locator('a').first().getAttribute('href'),item.filePage);
 assert.equal(await photo.locator('a').last().getAttribute('href'),item.licenseUrl);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 for(const slug of ['thanh-tien','cam-ne']){
 assert.equal((await page.goto('/lang-nghe/'+slug)).status(),200);
 assert.equal(await page.locator('.village-editorial').count(),0);
 }
 await ctx.close(); console.log(lang,width,'PASS');
 }
} finally {await browser.close();}
console.log('PASS: 8 sourced village photographs with localized captions, credits and working asset URLs, 2 omissions.');
