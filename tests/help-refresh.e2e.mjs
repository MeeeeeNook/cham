// Local-only server, no external calls. BASE=http://127.0.0.1:3129 CHROME=... node tests/help-refresh.e2e.mjs
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const base=process.env.BASE||'http://127.0.0.1:3129';
assert.equal(new URL(base).hostname,'127.0.0.1');
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try {
 for(const [lang,viewport] of [['vi',{width:1366,height:900}],['en',{width:390,height:844}]]) {
   const ctx=await browser.newContext({baseURL:base,viewport});
   await ctx.addCookies([{name:'cham_l',value:lang,url:base}]);
   const page=await ctx.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   assert.equal((await page.goto('/huong-dan')).status(),200);
   for(const id of ['mua','sang-ten','mua-lai','xuong','bo-suu-tap','lich-trinh','ngoai-tuyen','hoi-xuong']) assert.equal(await page.locator('section#'+id).count(),1,id);
   const text=await page.locator('main').innerText();
   for(const term of lang==='vi'?['không giữ tiền hộ','quyền sở hữu pháp lý','20 bản trong 30 ngày','tối đa 4 làng']:['hold money in escrow','legal ownership','20 copies for 30 days','up to four villages']) assert(text.includes(term),term);
   for(const href of ['/yeu-thich','/lang-nghe/lich-trinh','/ngoai-tuyen/index.html','/hoi-dap','/huong-dan/xuong','/dieu-khoan']) assert(await page.locator('main a[href="'+href+'"]').count()>0,href);
   if(process.env.EXPECT_GUEST_MAIL==='on') assert((await page.locator('#hoi-xuong').innerText()).includes(lang==='vi'?'24 giờ':'24 hours'));
   else assert((await page.locator('#hoi-xuong').innerText()).includes(lang==='vi'?'hiện chưa bật':'are not enabled'));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.locator('main a[href="/huong-dan/xuong"]').first().click();
   await page.waitForURL('**/huong-dan/xuong');
   const seller=await page.locator('main').innerText();
   for(const x of ['16','25','9','100%'])assert(seller.includes(x),x);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   for(const path of ['/lang-nghe/lich-trinh','/ngoai-tuyen/index.html','/hoi-dap','/dieu-khoan']) assert.equal((await page.goto(path)).status(),200,path);
   assert.deepEqual(errors,[]);
   await ctx.close();
   console.log('PASS',lang,viewport.width,'guide anchors, bilingual copy, feature links and status, seller label options, no overflow');
 }
} finally {await browser.close();}
