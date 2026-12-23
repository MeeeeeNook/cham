// Run against an isolated local demo app only. See test harness DATABASE_URL and BASE guards.
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { chromium, devices } from '@playwright/test';
const dbUrl=new URL(process.env.DATABASE_URL||'http://invalid'),base=new URL(process.env.BASE||'http://127.0.0.1:3143');
assert(['127.0.0.1','localhost','[::1]'].includes(dbUrl.hostname)&&dbUrl.pathname==='/cham_mobile_ab','Disposable local database only');
assert(['127.0.0.1','localhost','[::1]'].includes(base.hostname),'Disposable local app only');
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
const evidence=process.env.MOBILE_LAYOUT_EVIDENCE;
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();
const created=[];
try{
 for (const locale of ['vi-VN','en-US']){
  const ctx=await browser.newContext({locale,viewport:{width:393,height:844}}),page=await ctx.newPage();
  const go=async path=>{const r=await page.goto(new URL(path,base).href,{waitUntil:'load'});assert.equal(r.status(),200);await page.evaluate(()=>document.fonts.ready);};
  async function check(width,signedIn){
   await page.setViewportSize({width,height:844});await go('/');
   const dimensions=await page.evaluate(()=>{const r=e=>e.getBoundingClientRect(),header=document.querySelector('.tbar');return {width:document.documentElement.scrollWidth,innerWidth,items:Array.from(header.querySelectorAll('.end>a,.end>.pop>summary,.logo,.find')).filter(e=>r(e).width&&r(e).height).map(e=>({label:e.getAttribute('aria-label')||e.textContent.trim(),x:r(e).x,right:r(e).right,w:r(e).width,h:r(e).height,tag:e.tagName})),mobile:getComputedStyle(document.querySelector('.site .tabs')).display!=='none'}});
   assert.equal(dimensions.width,width,JSON.stringify(dimensions));assert(dimensions.items.every(i=>i.x>=0&&i.right<=width+.5),JSON.stringify(dimensions));
   for(const i of dimensions.items.filter(x=>x.tag==='SUMMARY'))if(width<900)assert(i.w>=43.9&&i.h>=43.9,`Too-small target ${locale} ${width} ${i.label}: ${i.w}×${i.h}`);
   const find=page.locator('.tbar .find'),search=page.locator('.tbar .end>a.mb1');
   if(width>=900&&width<=1049){assert(!(await find.isVisible()));assert(await search.isVisible());}
   if(width>=1050)assert(await find.isVisible());
   for(const summary of [page.locator('.tbar .lang-pop summary'),page.locator('.tbar .pop.mb1 summary')]){
    if(await summary.isVisible()){
     await summary.click();const bounds=await summary.locator('..').locator('div').first().boundingBox();
     assert(bounds&&bounds.x>=-.5&&bounds.x+bounds.width<=width+.5,`Popup overflow ${locale} ${width}: ${JSON.stringify(bounds)}`);
     await page.keyboard.press('Escape');assert.equal(await summary.locator('..').getAttribute('open'),null);
    }
   }
   if(evidence&&[320,393,900].includes(width))await page.screenshot({path:`${evidence}/header-${locale}-${signedIn?'signed':'guest'}-${width}.png`});
   console.log('✓ header',locale,width,signedIn?'signed-in':'guest',dimensions.items.filter(i=>i.tag==='SUMMARY').map(i=>Math.round(i.w)+'×'+Math.round(i.h)).join(','));
  }
  for(const width of [320,360,393,900,1024,1050])await check(width,false);
  const mail='qa-mobile-'+locale.toLowerCase()+'@cham.test';created.push(mail);
  await go('/dang-ky?tiep=/');await page.getByLabel(locale==='vi-VN'?'Họ tên':'Full name').fill('QA mobile layout');
  await page.locator('input[name="contact"]').fill(mail);
  await page.locator('input[type=password]').first().fill('local-qa-mobile-123');
  await page.getByRole('checkbox').check();await page.getByRole('button',{name:locale==='vi-VN'?'Tạo tài khoản':'Create account',exact:true}).click();
  await page.waitForURL(u=>u.pathname==='/');await page.waitForLoadState('networkidle');
  for(const width of [320,360,393])await check(width,true);
  await ctx.close();
 }
 const lcp=[],cls=[];
 for(let i=1;i<=3;i++){
  const ctx=await browser.newContext({...devices['Pixel 5'],viewport:{width:393,height:851},locale:'vi-VN',serviceWorkers:'block'});
  await ctx.addInitScript(()=>{window.metrics={cls:0,lcp:0,shifts:[]};new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput){window.metrics.cls+=e.value;window.metrics.shifts.push({value:e.value,sources:e.sources.map(s=>({tag:s.node?.tagName,prev:s.previousRect.y,next:s.currentRect.y}))})}}).observe({type:'layout-shift',buffered:true});new PerformanceObserver(list=>{window.metrics.lcp=list.getEntries().at(-1).startTime}).observe({type:'largest-contentful-paint',buffered:true})});
  const p=await ctx.newPage(),dev=await ctx.newCDPSession(p);await dev.send('Network.enable');await dev.send('Network.clearBrowserCache');await dev.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'});await dev.send('Emulation.setCPUThrottlingRate',{rate:4});
  const r=await p.goto(new URL('/bai/cuon-so-sen-cua-ong-noi',base).href,{waitUntil:'load'});assert.equal(r.status(),200);await p.waitForTimeout(1600);const m=await p.evaluate(()=>window.metrics);cls.push(m.cls);assert(m.cls<.1,JSON.stringify(m));
  if(evidence&&i===1)await p.screenshot({path:evidence+'/article-stable-mobile.png'});
  await dev.send('Network.clearBrowserCache');
  await p.goto(new URL('/san-pham',base).href,{waitUntil:'load'});await p.waitForTimeout(1600);
  assert.equal(await p.locator('.pgrid .pc img[fetchpriority=high]').count(),0);
  assert(await p.locator('.pgrid .pc img').evaluateAll(a=>a.every(i=>i.loading==='lazy')));
  const q=await p.evaluate(()=>window.metrics);lcp.push(q.lcp);
  await ctx.close();console.log('✓ article CLS',m.cls,'product LCP',q.lcp);
 }
 console.log('Mobile layout and cold repeat PASS',JSON.stringify({cls,lcp}));
}finally{await browser.close();for(const email of created)await db.query('delete from cham.users where email=$1',[email]);await db.end()}
