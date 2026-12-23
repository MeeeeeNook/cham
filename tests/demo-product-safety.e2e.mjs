import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import pg from 'pg';
const BASE=process.env.BASE,dsn=process.env.DATABASE_URL,u=new URL(dsn);
assert.equal(new URL(BASE).origin,'http://127.0.0.1:3182');assert.equal(u.hostname,'127.0.0.1');assert.equal(u.port,'5498');assert.equal(u.pathname,'/cham_product_safety_browser');
const m=JSON.parse(fs.readFileSync('docs/demo-product-safety-corrections.json','utf8'));
const client=new pg.Client({connectionString:dsn});await client.connect();
const {rows: demo}=await client.query("SELECT p.slug,p.status,a.id AS artisan_id,a.name AS artisan_name FROM cham.products p JOIN cham.artisans a ON a.id=p.artisan_id WHERE p.slug=ANY($1)",[m.rows.map(r=>r.productSlug)]);
const {rows:[passport]}=await client.query("SELECT h.code,h.snapshot_hash FROM cham.passports h JOIN cham.products p ON p.id=h.product_id WHERE p.slug='binh-gom-men-lam-ve-sen' LIMIT 1");
await client.end();assert.equal(demo.length,17);assert(passport);
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
  for(const lang of ['vi','en']){
    const ctx=await browser.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,locale:lang==='en'?'en-US':'vi-VN',baseURL:BASE});
    await ctx.addCookies([{name:'cham_l',value:lang,url:BASE}]);const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=500)errors.push(String(r.status()))});
    const go=async p=>{assert.equal((await page.goto(p,{waitUntil:'domcontentloaded'})).status(),200);return page.locator('main').innerText()};
    for(const p of demo.filter(p=>p.status==='active')){
      const text=await go('/san-pham/'+p.slug);
      assert(text.includes(lang==='vi'?'Sản phẩm minh họa':'Demonstration product'));assert(text.includes(lang==='vi'?'Chưa có chứng nhận OCOP được xác minh':'No verified OCOP certification'));
      assert(text.includes(lang==='vi'?'Kích thước dự kiến':'Estimated dimensions'));assert(text.includes(lang==='vi'?'Khối lượng dự kiến':'Estimated weight'));
      assert(!text.includes('0900000000'));assert(text.includes(lang==='vi'?'không có địa chỉ hoặc giờ mở cửa được xác minh':'no verified address or opening hours'));
      assert(text.includes(lang==='vi'?'không phải kết quả thử nghiệm an toàn':'not safety-test results'));
    }
    const ps=await go('/p/'+passport.code);
    assert(ps.includes(lang==='vi'?'nội dung khi cấp có thể chứa hướng dẫn minh họa cũ chưa thử nghiệm':'archived issue-time record may contain old, untested demonstration guidance')||ps.includes(lang==='vi'?'Nội dung khi cấp có thể chứa hướng dẫn minh họa cũ chưa thử nghiệm':'archived issue-time record may contain old, untested demonstration guidance'));
    assert(ps.includes(lang==='vi'?'Chưa có chứng nhận OCOP được xác minh':'No verified OCOP certification'));
    assert.equal(await page.locator(".hash").textContent(),passport.snapshot_hash);
    const a=demo.find(p=>p.status==='active');const makerSlug=a.artisan_name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)+'-'+a.artisan_id.slice(0,8);
    const mt=await go('/nghe-nhan/'+makerSlug);assert(mt.includes(lang==='vi'?'Hồ sơ nghệ nhân minh họa':'Demonstration maker profile'));assert((await page.title()).includes(lang==='vi'?'minh họa':'demo'));
    const real=await go('/san-pham/local-ordinary-product');assert(!real.includes(lang==='vi'?'Sản phẩm minh họa':'Demonstration product'));assert(real.includes(lang==='vi'?'4 sao':'4 stars'));assert(real.includes('Ordinary test address'));assert(real.includes('09:00–10:00'));assert(!real.includes(lang==='vi'?'Kích thước dự kiến':'Estimated dimensions'));assert.equal(errors.length,0,JSON.stringify(errors));await ctx.close();
    console.log('PASS product safety browser',lang,demo.filter(p=>p.status==='active').length,'active product pages, legacy passport, maker, real fixture');
  }
}finally{await browser.close()}
