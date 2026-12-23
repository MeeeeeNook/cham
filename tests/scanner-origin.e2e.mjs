// Local-only UI smoke; no external navigation/records: BASE=http://127.0.0.1:3137 CHROME=... node tests/scanner-origin.e2e.mjs
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import QRCode from 'qrcode';
const base = new URL(process.env.BASE || 'http://127.0.0.1:3137');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname),'Local fixture only.');
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try {
 const ctx=await b.newContext({baseURL:base.origin,locale:'en-US'});
 await ctx.addCookies([{name:'cham_l',value:'en',url:base.origin}]);
 const p=await ctx.newPage();p.setDefaultTimeout(30000);
 await ctx.route('**/*',route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
 await p.goto('/quet',{waitUntil:'domcontentloaded'});
 const field=p.getByLabel('Or type the passport number, 10 characters');
 for(const value of ['https://outside.invalid/p/ABCDE12345','https://outside.invalid/t?e='+'A'.repeat(32)+'&m='+'B'.repeat(16),'AB!CDE12345']){
  await field.fill(value);await p.getByRole('button',{name:'Open',exact:true}).click();
  await p.getByText('Enter a 10-character passport number or a valid CHẠM tag link.',{exact:true}).waitFor();
  assert.equal(new URL(p.url()).pathname,'/quet');
 }
 // A foreign URL also stays on the scanner when provided by a real QR image.
 const bytes=await QRCode.toBuffer('https://outside.invalid/p/ABCDE12345',{width:400});
 await p.locator('input[type=file]').setInputFiles({name:'unrelated.png',mimeType:'image/png',buffer:bytes});
 await p.getByText('This is not a CHẠM tag.',{exact:true}).waitFor();
 assert.equal(new URL(p.url()).pathname,'/quet');
 // Expected route opened even if the synthetic code is absent from the fixture DB.
 await field.fill('abcde-12345');await p.getByRole('button',{name:'Open',exact:true}).click();
 await p.waitForURL(u=>u.pathname==='/p/ABCDE12345');
 console.log('PASS scanner rejects foreign manual URL and QR image; strict grouped manual code still routes locally');
}finally {await b.close();}
