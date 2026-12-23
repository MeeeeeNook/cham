import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {allowShopSupplement,parseShopSupplement,SUPPLEMENT_SHOPS} from '../src/lib/demo-shop-supplement';
const data=(name:string)=>JSON.parse(readFileSync(new URL('../docs/demo-shop-supplement/'+name,import.meta.url),'utf8'));
const products=data('products.json'),journals=data('journals.json');
// Parser-only synthetic photo manifest; integration tests use real reviewed bytes.
const photos=SUPPLEMENT_SHOPS.map((s,i)=>({filename:s.image,sha256:String(i+1).repeat(64),bytes:10000,source:'ai-generated',disclosureVi:'Ảnh minh họa AI',disclosureEn:'AI-generated illustration'}));
test('only exact bilingual reviewed product and journal targets accepted',()=>{
 const p=parseShopSupplement(products,journals,photos);
 assert.equal(p.products.length,5);assert.equal(p.journals.length,5);
 for(const e of p.products)assert.equal(e.days,null);
 for(const j of p.journals)assert.equal(j.publicationStatus,'draft');
});
test('refuse extra seller metadata, arbitrary scope, links, missing disclosures and unsuitable manifest',()=>{
 for(const mutate of [
  (p:any)=>p[0].price=10000,
  (p:any)=>p[0].shopSlug='real-shop',
  (p:any)=>p[0].name[0]='No demo label',
  (p:any)=>p[0].days=2,
 ]){
  const p=structuredClone(products);mutate(p);assert.throws(()=>parseShopSupplement(p,journals,photos));
 }
 for(const mutate of [
  (j:any)=>j[0].bodyVi=j[0].bodyVi.replace('Bài viết minh họa do CHẠM biên soạn cho xưởng mẫu.\n\n',''),
  (j:any)=>j[0].bodyEn=j[0].bodyEn.replace('/san-pham/dot-demo-dat-ben-cau-1','https://example.invalid/foreign'),
  (j:any)=>j[0].sourceNotes.sources[0]='https://example.invalid',
  (j:any)=>j[1].publicationStatus='published',
 ]){
  const j=structuredClone(journals);mutate(j);assert.throws(()=>parseShopSupplement(products,j,photos));
 }
 const f=structuredClone(photos);f[0].filename='../foreign.jpg';assert.throws(()=>parseShopSupplement(products,journals,f));
 assert.equal(allowShopSupplement({VERCEL_ENV:'preview',SEED_DEMO_SHOP_SUPPLEMENT:'1'}),false);
 assert.equal(allowShopSupplement({SEED_DEMO_SHOP_SUPPLEMENT:'0'}),false);
 assert.equal(allowShopSupplement({}),true);
});
