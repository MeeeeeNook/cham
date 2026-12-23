/** Local fixtures only. The synthetic "physical" flags are not real hardware. */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, dbUrl, users, workshops, products, images, productImages, nfcTags, passports } from '@/db';
import { issueBatch } from '@/lib/passport';
import { catalogNfcFlags, catalogNfcProductIds, publicSimulatorTag } from '@/lib/catalog-nfc';
async function main(){
 const url=new URL(dbUrl()||'https://invalid.invalid');
 assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.pathname==='/cham_nfc_catalog_test','Disposable local database required');
 const [owner]=await db.insert(users).values({name:'Synthetic NFC QA',email:'nfc-catalog@example.invalid',passwordHash:'unused'}).returning();
 const addShop=async(slug:string,demo=false,suspended=false)=>(await db.insert(workshops).values({slug:'qa-nfc-'+slug,name:'QA NFC '+slug,ownerId:owner.id,demo,craft:'gom',province:'Hà Nội',address:'fixture',phone:'0900000000',status:suspended?'suspended':'approved'}).returning())[0];
 const real=await addShop('real'), other=await addShop('other'), demo=await addShop('demo',true), suspended=await addShop('suspended',false,true);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aYxkAAAAASUVORK5CYII=','base64');
 const [im]=await db.insert(images).values({mime:'image/png',size:png.length,bytes:png,ownerId:owner.id}).returning();
 const cases=new Map<string,{id:string;physical:boolean;virtual:boolean}>();
 const add=async(key:string,w=real,tags:('physical'|'virtual'|'disabled'|'recalled'|'mismatch'|'none')[]=['none'],show=true)=>{
   const [p]=await db.insert(products).values({workshopId:w.id,craft:'gom',slug:'qa-nfc-'+key,name:'QA NFC '+key+' VI',nameEn:'QA NFC '+key+' EN',materials:'fixture clay',status:'active'}).returning();
   await db.insert(productImages).values({productId:p.id,imageId:im.id,position:0});
   if(tags.length){
    const b=await issueBatch({workshopId:w.id,productId:p.id,quantity:tags.length,madeOn:'2026-12-24',note:'local NFC catalog fixture',userId:owner.id});
    const pp=await db.select().from(passports).where(eq(passports.batchId,b.id)).orderBy(passports.serial);
    for(let i=0;i<tags.length;i++){
     const kind=tags[i];if(kind==='none')continue;
     if(kind==='recalled')await db.update(passports).set({status:'recalled'}).where(eq(passports.id,pp[i].id));
     await db.insert(nfcTags).values({uid:randomBytes(7).toString('hex').toUpperCase(),passportId:pp[i].id,workshopId:kind==='mismatch'?other.id:w.id,virtual:kind==='virtual',disabled:kind==='disabled'});
    }
   }
   if(!show)await db.update(products).set({status:'archived'}).where(eq(products.id,p.id));
   cases.set(key,{id:p.id,physical:show&&w.status==='approved'&&!w.demo&&tags.includes('physical'),virtual:show&&w.status==='approved'&&tags.includes('virtual')});
 };
 await add('enabled',real,['physical']);
 await add('disabled',real,['disabled']);
 await add('recalled',real,['recalled']);
 await add('virtual',real,['virtual']);
 await add('qr-only',real,['none']);
 await add('no-passport',real,[]);
 await add('mismatch',real,['mismatch']);
 await add('hidden',real,['physical'],false);
 await add('both',real,['physical','virtual']);
 await add('demo-virtual',demo,['virtual']);
 await add('demo-physical',demo,['physical']);
 await add('suspended-item',suspended,['physical']);
 const flags=await catalogNfcFlags([...cases.values()].map(c=>c.id));
 for(const c of cases.values())assert.deepEqual(flags.get(c.id)??{physical:false,virtual:false},{physical:c.physical,virtual:c.virtual},c.id);
 for(const kind of ['physical','virtual'] as const){
   const ids=(await catalogNfcProductIds(kind)).map(x=>x.id);
   assert.deepEqual([...new Set(ids)].sort(),[...cases.values()].filter(c=>c[kind]).map(c=>c.id).sort(),kind);
 }
 const sample=await publicSimulatorTag();assert(sample);
 const [tag]=await db.select().from(nfcTags).where(eq(nfcTags.uid,sample.uid));
 assert(tag.virtual&&tag.workshopId===demo.id&&tag.passportId);
 await db.update(nfcTags).set({disabled:true}).where(eq(nfcTags.id,tag.id));
 assert.equal(await publicSimulatorTag(),null);
 await db.update(nfcTags).set({disabled:false}).where(eq(nfcTags.id,tag.id));
 await db.update(passports).set({status:'recalled'}).where(eq(passports.id,tag.passportId));
 assert.equal(await publicSimulatorTag(),null);
 await db.update(passports).set({status:'active'}).where(eq(passports.id,tag.passportId));
 assert(await publicSimulatorTag());
 console.log('PASS all 12 catalog fixture states; physical and virtual exact sets, public simulator excludes disabled/recalled and real-shop virtual');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
