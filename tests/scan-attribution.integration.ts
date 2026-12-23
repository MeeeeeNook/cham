/** Disposable loopback database only. Signed proof bytes are local fixtures, not chips. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {and,eq} from 'drizzle-orm';
import {db,dbUrl,users,workshops,members,products,productImages,images,passports,scans,sessions,villageManagers,villages} from '@/db';
import {issueBatch} from '@/lib/passport';
import {scanSummary,scanNotFlagged} from '@/lib/stats';
import {tapProof} from '@/lib/tap';
import {sha,token} from '@/lib/util';
async function main(){
 const url=new URL(dbUrl()||'http://invalid');assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/cham_scan_stats_test');
 const [owner,manager,demo,preview,admin]=await db.insert(users).values([
 {name:'QA scan owner',email:'scan-owner@example.invalid',passwordHash:'unused'},
 {name:'QA scan village manager',email:'scan-manager@example.invalid',passwordHash:'unused'},
 {name:'QA scan demo customer',email:'scan-demo@example.invalid',passwordHash:'unused',demo:true},
 {name:'QA scan preview guest',email:'scan-preview@example.invalid',passwordHash:'unused',demo:true,guest:true},
 {name:'QA scan admin',email:'scan-admin@example.invalid',passwordHash:'unused',role:'admin'}
 ]).returning();
 const [v]=await db.insert(villages).values({slug:'scan-fixture-village',name:'QA scan village',craft:'gom',province:'Hà Nội'}).returning();
 await db.insert(villageManagers).values({villageId:v.id,userId:manager.id});
 const [real,illustrative]=await db.insert(workshops).values(['qa-scan-workshop','qa-scan-demo-workshop'].map((slug,i)=>({slug,name:slug,ownerId:owner.id,craft:'gom',province:'Hà Nội',address:'QA only',phone:'',villageId:v.id,status:'approved' as const,demo:i===1}))).returning();
 for(const w of [real,illustrative])await db.insert(members).values({workshopId:w.id,userId:owner.id,role:'owner'});
 const add=async(w:typeof real)=>{
  const [p]=await db.insert(products).values({workshopId:w.id,name:'QA scan product '+w.slug,slug:'qa-scan-product-'+w.slug,craft:'gom',materials:'fixture clay',status:'active'}).returning();
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aYxkAAAAASUVORK5CYII=','base64');
  const [im]=await db.insert(images).values({ownerId:owner.id,mime:'image/png',size:png.length,bytes:png}).returning();
  await db.insert(productImages).values({productId:p.id,imageId:im.id,position:0});
  const b=await issueBatch({workshopId:w.id,productId:p.id,quantity:2,madeOn:'2026-12-24',note:'local scan QA',userId:owner.id});
  return db.select().from(passports).where(eq(passports.batchId,b.id));
 };
 const [p,pApi]=await add(real),[d]=await add(illustrative);
 const base={workshopId:real.id,passportId:p.id}; const dbase={workshopId:illustrative.id,passportId:d.id};
 await db.insert(scans).values([
 {...base,via:'qr',visitor:'legacy-1'},
 {...base,via:'nfc',visitor:'legacy-1'},
 {...base,via:'qr',visitor:'same-browser',provenance:'qr_link',testActivity:false},
 {...base,via:'qr',visitor:'same-browser',provenance:'qr_link',testActivity:false},
 {...base,via:'nfc',visitor:'same-browser',provenance:'nfc_registered',testActivity:false},
 {...base,via:'nfc',visitor:'simulated-browser',provenance:'nfc_simulated',testActivity:true},
 {...base,via:'qr',visitor:'known-demo',provenance:'qr_link',testActivity:true},
 {...dbase,via:'nfc',visitor:'legacy-demo'},
 {...dbase,via:'qr',visitor:'demo-new',provenance:'qr_link',testActivity:true},
 ]);
 assert.deepEqual(await scanSummary(eq(scans.workshopId,real.id)),{total:7,browsers:4,link:4,registered:1,simulated:1,legacyNfc:1,knownTest:2,notFlagged:3,legacyContext:2});
 assert.equal((await scanSummary(and(eq(scans.workshopId,real.id),scanNotFlagged))).total,3);
 const ds=await scanSummary(eq(scans.workshopId,illustrative.id));assert.equal(ds.total,2);assert.equal(ds.notFlagged,0);
 const legacy=await db.select().from(scans).where(eq(scans.visitor,'legacy-1'));assert(legacy.every(x=>x.provenance===null&&x.testActivity===null));assert.deepEqual(legacy.map(x=>x.via).sort(),['nfc','qr']);
 const session=async(id:string)=>{const s=token();await db.insert(sessions).values({id:sha(s),userId:id,expiresAt:new Date(Date.now()+3600000)});return s};
 const f=process.env.SCAN_STATS_FIXTURE;
 const regOnce='1234567890abcdef',simOnce='abcdef1234567890';
 if(f)writeFileSync(f,JSON.stringify({real:real.slug,demo:illustrative.slug,owner:await session(owner.id),manager:await session(manager.id),admin:await session(admin.id),demoUser:await session(demo.id),previewUser:await session(preview.id),apiCode:pApi.code,apiPassport:pApi.id,demoPassport:d.id,demoCode:d.code,regOnce,simOnce,regProof:await tapProof(pApi.code,false,regOnce),simProof:await tapProof(pApi.code,true,simOnce)}),{mode:0o600});
 console.log('PASS legacy context/provenance remain null, QR/link + registered/sim/legacy NFC distinct, browser token counts dedup distinct, demo scope and known-test exclusion; local API fixture ready (not hardware)');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
