/** Fresh local DB with actual approved supplement and seed; no production browsing. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium,devices} from '@playwright/test';
import pg from 'pg';
const base=new URL(process.env.BASE||'http://invalid'),url=new URL(process.env.DATABASE_URL||'http://invalid');
assert.equal(base.hostname,'127.0.0.1');assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/cham_shop_supplement_browser_test');
const data=name=>JSON.parse(readFileSync(new URL('../docs/demo-shop-supplement/'+name,import.meta.url),'utf8'));
const products=data('products.json'),journals=data('journals.json');
const db=new pg.Client({connectionString:url.href});await db.connect();
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 for(const [lang,mobile] of [['vi',true],['en',false]]){
  const en=lang==='en',ctx=await browser.newContext({...(mobile?{...devices['iPhone 13'],defaultBrowserType:undefined}:{viewport:{width:1366,height:900}}),baseURL:base.origin});
  await ctx.addCookies([{name:'cham_l',value:lang,url:base.origin}]);const p=await ctx.newPage();
  for(const [i,item] of products.entries()){
   assert.equal((await p.goto('/san-pham/'+item.productSlug)).status(),200);
   assert.equal(await p.locator('h1').innerText(),item.name[en?1:0]);
   await p.getByText(en?'Demonstration product':'Sản phẩm minh họa',{exact:true}).waitFor();
   await p.locator('.pd img').first().waitFor();assert(await p.locator('.pd img').first().evaluate(async x=>{await x.decode();return x.naturalWidth>0}));
   assert.match(await p.locator('main').innerText(),en?/AI-generated|AI illustration|AI-generated illustration/i:/AI/);
   assert.equal(await p.getByText(en?'There are no active passports for this product.':'Chưa có hộ chiếu đang hoạt động cho món này.',{exact:false}).count(),1);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const j=journals[i];assert.equal((await p.goto('/bai/'+j.slug)).status(),200);
   assert.equal(await p.locator('h1').innerText(),en?j.titleEn+' (demo)':j.titleVi+' (minh họa)');
   await p.getByText(en?'Demo article, excluded from qualified opening metrics.':'Bài minh họa, không tính vào chỉ số lượt mở đủ điều kiện.',{exact:true}).waitFor();
   await p.getByText(en?'This illustrative article was written by CHẠM for a fictional sample workshop.':'Bài viết minh họa do CHẠM biên soạn cho xưởng mẫu.',{exact:true}).waitFor();
   for(const slug of j.productSlugs)assert(await p.locator('article a[href="/san-pham/'+slug+'"]').count()>0);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await ctx.close();
 }
 const rows=(await db.query('select views,qualified_engaged_views,demo from cham.posts where slug=any($1)',[journals.map(j=>j.slug)])).rows;
 assert.equal(rows.length,5);assert(rows.every(r=>r.demo&&!r.views&&!r.qualified_engaged_views));
 console.log('PASS 10 exact supplement pages in VI/mobile and EN/desktop, image decoded, demo disclosures, valid source-product links, no real claims or qualified metric increment');
}finally{await browser.close();await db.end();}
