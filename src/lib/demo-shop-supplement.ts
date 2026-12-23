import { SAMPLE_SHOPS } from './demo-expansion-data';
export const SHOP_SUPPLEMENT_RELEASE='demo_shop_supplement_20261224_v1';
export const SHOP_SUPPLEMENT_COMMIT='9356448c0d646d899205d0511550b6bafb02f0a6';
const JOURNAL_SLUGS=['nhat-ky-dat-ben-cau-dat-binh-canh-cua-so','nhat-ky-soi-may-cao-hai-o-vai-cham','nhat-ky-moc-vang-nang-goc-ban-gon','nhat-ky-non-hien-pho-chiec-quai','nhat-ky-net-chi-mua-khoang-trong'];
export const SUPPLEMENT_SHOPS=SAMPLE_SHOPS.map((s,i)=>({
 ...s,shopSlug:'dot-demo-'+s.slug,productSlug:'dot-demo-'+s.slug+'-3',journalSlug:JOURNAL_SLUGS[i],
 ownerEmail:'qa-dot-seller-'+String(i+1).padStart(2,'0')+'@example.invalid',
 ownerNames:[s.owner+' (demo)','Nhà bán thử CHẠM '+String(i+1).padStart(2,'0')+' (demo)'],
 shopName:s.name+' (minh họa / demo)',image:s.slug+'-3.jpg',
}));
type Pair=[string,string];
export type ShopProduct={shopSlug:string;productSlug:string;craft:string;name:Pair;summary:Pair;story:Pair;pattern:Pair;materials:Pair;dimensions:Pair;weight:string;days:null;origin:Pair;source:Pair;usage:Pair;care:Pair;steps:[Pair,Pair][];image:string};
export type ShopJournal={slug:string;workshopSlug:string;kind:'story';craft:string;demo:true;publicationStatus:'draft';titleVi:string;titleEn:string;excerptVi:string;excerptEn:string;bodyVi:string;bodyEn:string;tags:string[];productSlugs:string[];wordCountVi:number;wordCountEn:number;sourceNotes:{commit:string;sources:string[];scope:string}};
export type ShopPhoto={filename:string;sha256:string;bytes:number;source:'ai-generated';disclosureVi:string;disclosureEn:string};
const object=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const fail=(m:string):never=>{throw Error('Invalid bounded demo supplement: '+m)};
function keys(v:unknown,ks:string[]) {if(!object(v)||Object.keys(v).length!==ks.length||ks.some(k=>!Object.hasOwn(v,k)))fail('schema'); return v as Record<string,unknown>;}
function str(v:unknown,max:number,min=1):string {if(typeof v!=='string'||v.trim().length<min||v.length>max||/[\u0000\u0001]/.test(v))fail('string');return v as string;}
function pair(v:unknown,max:number):Pair {if(!Array.isArray(v)||v.length!==2)fail('bilingual pair');const a=v as unknown[];return [str(a[0],max),str(a[1],max)];}
function array(v:unknown,n:number){if(!Array.isArray(v)||v.length!==n)fail('exact count '+n);return v as unknown[];}
function same(a:unknown,b:unknown){if(a!==b)fail('unexpected value');}
function distinct(values:string[]){if(new Set(values).size!==values.length)fail('duplicates');}
export function allowShopSupplement(env:Record<string,string|undefined>){return env.VERCEL_ENV!=='preview'&&env.SEED_DEMO_SHOP_SUPPLEMENT!=='0';}
export function parseShopSupplement(productsRaw:unknown,journalsRaw:unknown,photosRaw:unknown){
 const products=array(productsRaw,5).map((r,i)=>{
  const e=SUPPLEMENT_SHOPS[i],p=keys(r,['shopSlug','productSlug','craft','name','summary','story','pattern','materials','dimensions','weight','days','origin','source','usage','care','steps','image']);
  same(p.shopSlug,e.shopSlug);same(p.productSlug,e.productSlug);same(p.image,e.image);same(p.craft,e.craft);same(p.days,null);
  const name=pair(p.name,100);if(!name[0].endsWith(' (minh họa)')||!name[1].endsWith(' (demo)'))fail('product labels');
  same(p.weight,'Chưa xác định / Not determined');
  const summary=pair(p.summary,400),story=pair(p.story,5000),pattern=pair(p.pattern,2000),materials=pair(p.materials,2000),dimensions=pair(p.dimensions,400),origin=pair(p.origin,1000),source=pair(p.source,1000),usage=pair(p.usage,1000),care=pair(p.care,1000);
  if(!Array.isArray(p.steps)||p.steps.length<2||p.steps.length>8)fail('proposed steps');
  const steps=(p.steps as unknown[]).map(s=>{const a=array(s,2);return [pair(a[0],150),pair(a[1],1000)] as [Pair,Pair]});
  return {shopSlug:e.shopSlug,productSlug:e.productSlug,craft:e.craft,name,summary,story,pattern,materials,dimensions,weight:p.weight as string,days:null,origin,source,usage,care,steps,image:e.image} satisfies ShopProduct;
 });
 const journals=array(journalsRaw,5).map((r,i)=>{
  const e=SUPPLEMENT_SHOPS[i],j=keys(r,['slug','workshopSlug','kind','craft','demo','publicationStatus','titleVi','titleEn','excerptVi','excerptEn','bodyVi','bodyEn','tags','productSlugs','wordCountVi','wordCountEn','sourceNotes']);
  same(j.slug,e.journalSlug);same(j.workshopSlug,e.shopSlug);same(j.kind,'story');same(j.craft,e.craft);same(j.demo,true);same(j.publicationStatus,'draft');
  const titleVi=str(j.titleVi,120),titleEn=str(j.titleEn,140),excerptVi=str(j.excerptVi,265),excerptEn=str(j.excerptEn,285),bodyVi=str(j.bodyVi,20000,1800),bodyEn=str(j.bodyEn,24000,1800);
  if(!bodyVi.startsWith('Bài viết minh họa do CHẠM biên soạn cho xưởng mẫu.\n\n')||!bodyEn.startsWith('This illustrative article was written by CHẠM for a fictional sample workshop.\n\n'))fail('journal initial disclosures');
  const productSlugs=[e.shopSlug+'-1',e.shopSlug+'-2'];same(JSON.stringify(j.productSlugs),JSON.stringify(productSlugs));
  for(const body of [bodyVi,bodyEn]){
   const links=[...body.matchAll(/\]\(([^)]+)\)/g)].map(m=>m[1]);
   if(links.length!==2||links.some(x=>!productSlugs.some(p=>x==='/san-pham/'+p))||new Set(links).size!==2)fail('journal exact product links');
  }
  const sourceNotes=keys(j.sourceNotes,['commit','sources','scope']);same(sourceNotes.commit,SHOP_SUPPLEMENT_COMMIT);
  const expected=['https://github.com/MeeeeeNook/cham/blob/'+SHOP_SUPPLEMENT_COMMIT+'/src/lib/demo-expansion-data.ts','https://github.com/MeeeeeNook/cham/blob/'+SHOP_SUPPLEMENT_COMMIT+'/src/lib/demo-expansion.ts',...productSlugs.map(p=>'https://cham-beta-steel.vercel.app/san-pham/'+p)];
  same(JSON.stringify(sourceNotes.sources),JSON.stringify(expected));
  if(!Array.isArray(j.tags)||j.tags.length>6)fail('tags');
  const tags=(j.tags as unknown[]).map(t=>str(t,50));distinct(tags);
  for(const n of [j.wordCountVi,j.wordCountEn])if(!Number.isSafeInteger(n)||Number(n)<400||Number(n)>1000)fail('word count evidence');
  return {slug:e.journalSlug,workshopSlug:e.shopSlug,kind:'story',craft:e.craft,demo:true,publicationStatus:'draft',titleVi,titleEn,excerptVi,excerptEn,bodyVi,bodyEn,tags,productSlugs,wordCountVi:j.wordCountVi as number,wordCountEn:j.wordCountEn as number,sourceNotes:{commit:SHOP_SUPPLEMENT_COMMIT,sources:expected,scope:str(sourceNotes.scope,1500)}} satisfies ShopJournal;
 });
 const photos=array(photosRaw,5).map((r,i)=>{
  const p=keys(r,['filename','sha256','bytes','source','disclosureVi','disclosureEn']);same(p.filename,SUPPLEMENT_SHOPS[i].image);same(p.source,'ai-generated');
  const sha256=str(p.sha256,64);if(!/^[a-f0-9]{64}$/.test(sha256)||!Number.isSafeInteger(p.bytes)||Number(p.bytes)<1000||Number(p.bytes)>350000)fail('photo hash/size');
  const disclosureVi=str(p.disclosureVi,300),disclosureEn=str(p.disclosureEn,300);
  if(!/AI/i.test(disclosureVi)||!/AI/i.test(disclosureEn))fail('image AI disclosure');
  return {filename:p.filename as string,sha256,bytes:p.bytes as number,source:'ai-generated',disclosureVi,disclosureEn} satisfies ShopPhoto;
 });
 distinct(products.map(p=>p.productSlug));distinct(journals.map(j=>j.slug));distinct(photos.map(p=>p.sha256));
 return {products,journals,photos};
}
