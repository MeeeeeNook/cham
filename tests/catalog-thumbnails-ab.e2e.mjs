/** Exact local production builds, same isolated DB, same emulation. */
import assert from 'node:assert/strict';
import {chromium,devices} from '@playwright/test';
import fs from 'node:fs';
const sites={base:process.env.BASE_OFF,variant:process.env.BASE_ON};
for(const site of Object.values(sites))assert.equal(new URL(site).hostname,'127.0.0.1');
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const rows=[];
async function measure(path,iteration,name){
 const ctx=await b.newContext({...devices['Pixel 5'],viewport:{width:393,height:851},serviceWorkers:'block',locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh'});
 await ctx.addInitScript(()=>{window.__perf={lcp:0,cls:0};new PerformanceObserver(list=>{window.__perf.lcp=list.getEntries().at(-1).startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__perf.cls+=e.value}).observe({type:'layout-shift',buffered:true})});
 const p=await ctx.newPage(), c=await ctx.newCDPSession(p);await c.send('Network.enable');await c.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'});await c.send('Emulation.setCPUThrottlingRate',{rate:4});
 const errors=[],failed=[];p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>failed.push({url:r.url(),reason:r.failure()?.errorText}));
 for(const cache of ['cold','warm']){
  await c.send('Network.setCacheDisabled',{cacheDisabled:false});if(cache==='cold')await c.send('Network.clearBrowserCache');
  const resp=await p.goto(sites[name]+path,{waitUntil:'load',timeout:60000});
  await p.waitForFunction(()=>Array.from(document.images).filter(i=>{const r=i.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight}).every(i=>i.complete&&i.naturalWidth>0),{},{timeout:20000});
  await p.waitForTimeout(1600);await p.waitForLoadState('networkidle',{timeout:30000});
  const m=await p.evaluate(({path})=>{const n=performance.getEntriesByType('navigation')[0],rs=performance.getEntriesByType('resource');return {...window.__perf,ttfb:n.responseStart,load:n.loadEventEnd,fcp:performance.getEntriesByType('paint').find(x=>x.name==='first-contentful-paint')?.startTime??null,transferBytes:n.transferSize+rs.reduce((a,r)=>a+r.transferSize,0),imageBytes:rs.filter(r=>new URL(r.name).pathname.startsWith('/anh/')).reduce((a,r)=>a+r.transferSize,0),thumbRequests:rs.filter(r=>r.name.includes('/anh/thu-nho/')).length,images:[...document.querySelectorAll(path==='/'?'.mos img':'.pgrid .pc img')].map(i=>({src:i.getAttribute('src'),current:new URL(i.currentSrc||i.src).pathname,alt:i.alt,loading:i.loading,visible:i.getBoundingClientRect().top<innerHeight,natural:i.naturalWidth})),overflow:document.documentElement.scrollWidth-innerWidth,cardsText:[...document.querySelectorAll(path==='/'?'.mos a':'.pgrid .pc')].map(a=>a.textContent.trim()),dpr:devicePixelRatio}},{path});
  const row={path,iteration,name,cache,status:resp.status(),...m,pageErrors:errors.splice(0),failed:failed.splice(0)};
  assert.equal(row.status,200);assert.equal(row.overflow,0);assert(!row.images.filter(i=>i.visible).some(i=>i.natural<1));assert.deepEqual(row.pageErrors,[]);assert.deepEqual(row.failed.filter(f=>!(f.reason==='net::ERR_ABORTED'&&new URL(f.url).searchParams.has('_rsc'))),[]);
  if(name==='base'||path==='/')assert.equal(row.thumbRequests,0);else assert(row.thumbRequests>0,'actual derivative request required');
  rows.push(row);if(process.env.THUMB_AB_LOG)fs.writeFileSync(process.env.THUMB_AB_LOG,JSON.stringify(rows,null,2));
  console.log(JSON.stringify({path,iteration,name,cache,dpr:row.dpr,lcp:row.lcp,fcp:row.fcp,load:row.load,bytes:row.transferBytes,imageBytes:row.imageBytes,thumbRequests:row.thumbRequests,cls:row.cls}));
  if(cache==='warm'&&iteration===1&&process.env.THUMB_AB_SHOTS)await p.screenshot({path:process.env.THUMB_AB_SHOTS+'/'+name+(path==='/'?'-home':'-catalog')+'.png'});
 }
 await ctx.close();
}
try{
 for(const path of ['/san-pham','/'])for(let i=1;i<=3;i++)for(const name of i%2?['base','variant']:['variant','base'])await measure(path,i,name);
 for(const path of ['/san-pham','/']){
  const a=rows.find(r=>r.name==='base'&&r.path===path),v=rows.find(r=>r.name==='variant'&&r.path===path);
  assert.deepEqual(a.images.map(i=>[i.src,i.alt,i.loading]),v.images.map(i=>[i.src,i.alt,i.loading]));assert.deepEqual(a.cardsText,v.cardsText);
 }
 const ctx=await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:3});
 const p=await ctx.newPage();await p.goto(sites.variant+'/san-pham',{waitUntil:'load'});
 assert.equal(await p.locator('.pc img').evaluateAll(imgs=>imgs.filter(i=>i.currentSrc.includes('/anh/thu-nho/')).length),0);
 const link=await p.locator('.pgrid .pc').first().getAttribute('href');assert(link);
 await p.goto(sites.variant+link,{waitUntil:'load'});await p.locator('.gl .big img').waitFor();
 assert(!(await p.locator('.gl .big img').getAttribute('src')).includes('/thu-nho/'));
 await p.locator('.gl .big').click();const full=p.locator('dialog[open] img');await full.waitFor();assert(!(await full.getAttribute('src')).includes('/thu-nho/'));
 await ctx.close();
 console.log('PASS matched card text/original src/alt/loading; actual catalog thumb requests, unchanged homepage, high-DPR original and full product detail/zoom unchanged.');
}finally{await b.close();}
