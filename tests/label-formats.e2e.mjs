// Only against a disposable locally seeded test batch; LOCAL_FIXTURE contains its test cookie, never production credentials.
import assert from 'node:assert/strict';import { readFileSync,mkdirSync } from 'node:fs';import { chromium } from '@playwright/test';import sharp from 'sharp';import jsQR from 'jsqr';
const BASE=process.env.BASE??'http://127.0.0.1:3000', SHOTS=process.env.SHOTS;
assert.ok(['127.0.0.1','localhost'].includes(new URL(BASE).hostname),'Local test only');
const {batch,session}=JSON.parse(readFileSync(process.env.LOCAL_FIXTURE,'utf8'));
if(SHOTS)mkdirSync(SHOTS,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const ctx=await browser.newContext({baseURL:BASE,viewport:{width:1280,height:900}});await ctx.addCookies([{name:'cham_s',value:session,url:BASE,httpOnly:true},{name:'cham_l',value:'vi',url:BASE}]);const p=await ctx.newPage();
assert.equal((await p.goto('/in/'+batch)).status(),200);
assert.equal(await p.locator('.label').count(),25);
for(const [mode,heading] of [['standard','16'],['small','25'],['hang','9']]){
 await p.locator('select[name=size]').selectOption(mode);await p.getByRole('button',{name:'Đổi mẫu'}).click();await p.waitForURL(u=>u.searchParams.get('size')===mode);
 assert.equal(await p.locator('.label .q svg').count(),25);assert.equal(await p.locator('.label .claim b').count(),25);assert.equal(await p.locator('.label').filter({hasText:'MINH HỌA'}).count(),25);assert.equal(await p.locator('.label .hole').count(),mode==='hang'?25:0);assert.ok((await p.locator('.print').innerText()).includes('tối đa '+heading));
 const raw=await sharp(await p.locator('.label .q').first().screenshot()).ensureAlpha().raw().toBuffer({resolveWithObject:true});const qr=jsQR(new Uint8ClampedArray(raw.data),raw.info.width,raw.info.height);assert.ok(qr?.data.includes('/p/'));assert.ok(!qr.data.includes(await p.locator('.label .claim b').first().innerText()));
 if(SHOTS){await p.screenshot({path:SHOTS+'/'+mode+'.png'});await p.pdf({path:SHOTS+'/'+mode+'.pdf',format:'A4',printBackground:true,preferCSSPageSize:true});}
}
await browser.close(); console.log('PASS: label selector, identical 25 claim/QR pairs, hole only on hang tags; rendered three print layouts.');
