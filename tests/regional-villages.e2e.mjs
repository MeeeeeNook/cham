import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const BASE=process.env.BASE??'http://127.0.0.1:3000', SHOTS=process.env.SHOTS;
if(SHOTS)mkdirSync(SHOTS,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
for(const [w,h,lang] of [[390,844,'vi'],[1440,900,'en']]){
 const ctx=await browser.newContext({baseURL:BASE,viewport:{width:w,height:h}}); await ctx.addCookies([{name:'cham_l',value:lang,url:BASE}]);const p=await ctx.newPage();
 await p.goto('/lang-nghe');
 for(const [province,expected] of [['TP. Hồ Chí Minh',['Lái Thiêu','Tương Bình Hiệp']],['Vĩnh Long',['Mang Thít']],['Đồng Tháp',['Định Yên']],['Huế',['Thanh Tiên','Phường Đúc','Thủy Xuân']],['Đà Nẵng',['Mã Châu','Phố nghề đèn lồng Hội An','Cẩm Nê']]]){
  await p.locator('select[name=tinh]').selectOption(province); await p.getByRole('button',{name:lang==='vi'?'Lọc':'Filter'}).click();await p.waitForURL(u=>u.searchParams.get('tinh')===province);
  for(const name of expected)await p.getByRole('heading',{name,exact:true}).waitFor();
  assert.equal(await p.getByRole('heading',{name:'Bát Tràng',exact:true}).count(),0);
  if(SHOTS&&province==='TP. Hồ Chí Minh') await p.screenshot({path:SHOTS+'/'+w+'-'+lang+'-province-filter.png',fullPage:true});
 }
 await p.goto('/lang-nghe?vung=hoian');for(const name of ['Mã Châu','Phố nghề đèn lồng Hội An','Cẩm Nê'])await p.getByRole('heading',{name,exact:true}).waitFor();
 await p.goto('/lang-nghe?vung=hue');for(const name of ['Thanh Tiên','Phường Đúc','Thủy Xuân'])await p.getByRole('heading',{name,exact:true}).waitFor();
 await p.goto('/lang-nghe?vung=south');for(const name of ['Lái Thiêu','Tương Bình Hiệp','Mang Thít','Định Yên'])await p.getByRole('heading',{name,exact:true}).waitFor();
 assert.equal((await p.goto('/lang-nghe/lai-thieu')).status(),200);assert.ok((await p.locator('body').innerText()).includes(lang==='en'?'Southern Vietnamese everyday ceramics':'Gốm dân dụng Nam Bộ'));
 assert.equal(await p.getByRole('heading',{name:lang==='en'?'Plan your visit':'Lên kế hoạch đi thăm'}).count(),0);
 if(SHOTS)await p.screenshot({path:SHOTS+'/'+w+'-'+lang+'-village-detail.png',fullPage:true});
 await ctx.close();console.log(w,lang,'PASS');
}
await browser.close();console.log('PASS: 10 sourced villages, province and regional filters, bilingual profile without invented map location.');
