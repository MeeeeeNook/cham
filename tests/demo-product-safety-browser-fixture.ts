import assert from 'node:assert/strict';
import { db, dbUrl, products, settings, users, workshops } from '@/db';
import { readProductSafetyManifest, repairDemoProductSafety } from '@/lib/demo-product-safety';
import { SHOPS } from '@/lib/demo-data';
import { seedDemo } from '@/lib/demo';
const u=new URL(dbUrl()!);assert.equal(u.hostname,'127.0.0.1');assert.equal(u.port,'5498');assert.equal(u.pathname,'/cham_product_safety_browser');assert(!Object.keys(process.env).some(k=>/^CHAM.*_URL/.test(k)&&process.env[k]));assert(!process.env.MEDIA_URL);
async function run(){
  const m=await readProductSafetyManifest(),fixed=SHOPS.slice();SHOPS.splice(0,SHOPS.length,...m.allOriginalCanonicalShops);await seedDemo();SHOPS.splice(0,SHOPS.length,...fixed);await db.insert(settings).values({key:'demo_4',value:'synthetic browser fixture'});
  const r=await repairDemoProductSafety();assert.equal(r.updated.length,17);assert.equal(r.answers.length,9);
  const [owner]=await db.insert(users).values({name:'Local ordinary seller',email:'ordinary-local@example.invalid',passwordHash:'local-only'}).returning();
  const [w]=await db.insert(workshops).values({ownerId:owner.id,name:'Local ordinary workshop',slug:'local-ordinary-workshop',craft:'gom',status:'approved',demo:false,phone:'',province:'Local QA',address:'Ordinary test address',hours:'09:00–10:00',hoursEn:'09:00–10:00'}).returning();
  await db.insert(products).values({workshopId:w.id,slug:'local-ordinary-product',name:'Local ordinary product',nameEn:'Local ordinary product',craft:'gom',status:'active',ocop:4,dimensions:'Test dimensions',dimensionsEn:'Test dimensions',weight:'1 kg',makingDays:5,usage:'Ordinary test usage',usageEn:'Ordinary test usage'});
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
