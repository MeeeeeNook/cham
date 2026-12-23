// No actual mail: production-default OFF, disposable local fixture only.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const base=process.env.BASE || 'http://127.0.0.1:3133';
assert.equal(new URL(base).hostname,'127.0.0.1');
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
try {
  for (const lang of ['vi','en']) {
    const ctx=await b.newContext({viewport:{width:390,height:844},baseURL:base});
    await ctx.addCookies([{name:'cham_l',value:lang,url:base}]);
    const page=await ctx.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(String(e)));
    const demo=await page.goto('/nha-ban/gom-ben-lam');assert.equal(demo.status(),200);
    await page.getByRole('button',{name:lang==='vi'?'Hỏi xưởng':'Ask',exact:true}).first().click();
    assert.equal(await page.locator('[name=replyEmail]').count(),0);
    const tokenPage=await page.goto('/tra-loi-khach#confirm='+('a'.repeat(43)));
    assert.equal(tokenPage.headers()['referrer-policy'],'no-referrer');
    assert.equal(tokenPage.headers()['x-robots-tag'],'noindex, nofollow');
    assert.match(tokenPage.headers()['cache-control'],/no-store/);
    await page.getByRole('button',{name:lang==='vi'?'Xác nhận email':'Confirm email',exact:true}).waitFor();
    assert.equal(new URL(page.url()).hash,'');
    assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex, nofollow');
    assert.equal(await page.locator('meta[name=referrer]').getAttribute('content'),'no-referrer');
    await page.getByRole('button',{name:lang==='vi'?'Xác nhận email':'Confirm email',exact:true}).click();
    await page.getByRole('status').filter({hasText:lang==='vi'?'Đường dẫn không còn hiệu lực':'This link has expired'}).waitFor();
    await page.goto('/tra-loi-khach#bad');
    await page.getByText(lang==='vi'?'Đường dẫn không hợp lệ. Mở lại từ email.':'Invalid link. Open it again from your email.').waitFor();
    assert.equal(await page.getByRole('button',{name:lang==='vi'?'Xác nhận email':'Confirm email',exact:true}).count(),0);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);await ctx.close();
    console.log(`PASS ${lang}: demo ask has no email option; token fragment removed before action; noindex + no-referrer; invalid/default-off confirmation fails safely; no overflow`);
  }
}finally{await b.close()}
