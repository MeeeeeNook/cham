import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const BASE=process.env.BASE??'http://127.0.0.1:3000', SHOTS=process.env.SHOTS;
if(SHOTS)mkdirSync(SHOTS,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
for(const [w,h,lang] of [[390,844,'vi'],[1440,900,'en']]) {
 const ctx=await browser.newContext({baseURL:BASE,viewport:{width:w,height:h}}); await ctx.addCookies([{name:'cham_l',value:lang,url:BASE}]);
 const p=await ctx.newPage();
 assert.equal((await p.goto('/lang-nghe')).status(),200);
 await p.getByRole('link',{name:lang==='vi'?'Tự lên lịch trình':'Plan a trip'}).click();
 for(const slug of ['bat-trang','van-phuc','phu-vinh','chuong']) await p.locator(`input[value="${slug}"]`).check();
 await p.getByRole('button',{name:lang==='vi'?'Tạo lịch trình':'Build itinerary'}).click();
 await p.locator('.it-sheet').waitFor();
 assert.equal(await p.locator('.it-content ol>li').count(),4);
 assert.equal(await p.locator('.it-map svg circle').count(),4);
 assert.equal(await p.locator('.it-qr svg').count(),1);
 assert.ok((await p.locator('.it-sheet').innerText()).includes('Bát Tràng'));
 if(SHOTS){await p.screenshot({path:SHOTS+'/'+lang+'-itinerary.png',fullPage:true}); if(lang==='en') await p.pdf({path:SHOTS+'/itinerary-a4.pdf',format:'A4',printBackground:true,preferCSSPageSize:true});}
 await p.goto('/lang-nghe/lich-trinh?lang=bat-trang&lang=van-phuc&lang=phu-vinh&lang=chuong&lang=ha-thai&lang=unknown');assert.equal(await p.locator('.it-content ol>li').count(),4);await p.getByRole('status').waitFor();
 await ctx.close();
}
await browser.close(); console.log('PASS: picker, bounded selection, bilingual map+QR and printable PDF.');
