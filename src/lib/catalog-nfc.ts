import 'server-only';
import { and, eq, inArray, or } from 'drizzle-orm';
import { db, nfcTags, passports, products, workshops } from '@/db';
export type CatalogNfcKind = 'physical' | 'virtual';
/** Public catalog metadata, not a test of the hardware or an authentication proof. */
export const activePublicPassport = () => and(
  eq(passports.status,'active'),
  eq(passports.workshopId,products.workshopId),
  eq(products.status,'active'),
  eq(workshops.status,'approved'),
);
export const usableCatalogNfc = (kind?:CatalogNfcKind) => and(
  activePublicPassport(),
  eq(nfcTags.workshopId,passports.workshopId),
  eq(nfcTags.disabled,false),
  kind==='physical'?and(eq(nfcTags.virtual,false),eq(workshops.demo,false)):
  kind==='virtual'?eq(nfcTags.virtual,true):
  or(eq(nfcTags.virtual,true),eq(workshops.demo,false)),
);
export const catalogNfcProductIds = (kind:CatalogNfcKind) => db.select({id:passports.productId}).from(passports)
 .innerJoin(nfcTags,eq(nfcTags.passportId,passports.id))
 .innerJoin(products,eq(products.id,passports.productId))
 .innerJoin(workshops,eq(workshops.id,passports.workshopId))
 .where(usableCatalogNfc(kind));
export type CatalogNfcFlags={physical:boolean;virtual:boolean};
export async function catalogNfcFlags(ids:string[]):Promise<Map<string,CatalogNfcFlags>> {
 const result=new Map<string,CatalogNfcFlags>();
 if(!ids.length)return result;
 const rows=await db.select({id:passports.productId,virtual:nfcTags.virtual}).from(passports)
  .innerJoin(nfcTags,eq(nfcTags.passportId,passports.id))
  .innerJoin(products,eq(products.id,passports.productId))
  .innerJoin(workshops,eq(workshops.id,passports.workshopId))
  .where(and(usableCatalogNfc(),inArray(passports.productId,ids))).groupBy(passports.productId,nfcTags.virtual);
 for(const row of rows){const f=result.get(row.id)??{physical:false,virtual:false};f[row.virtual?'virtual':'physical']=true;result.set(row.id,f);}
 return result;
}
/** Public simulator can use an active virtual tag attached to an illustrative product only. */
export async function publicSimulatorTag(){
 const [row]=await db.select({uid:nfcTags.uid,counter:nfcTags.counter}).from(passports)
  .innerJoin(nfcTags,eq(nfcTags.passportId,passports.id))
  .innerJoin(products,eq(products.id,passports.productId))
  .innerJoin(workshops,eq(workshops.id,passports.workshopId))
  .where(and(usableCatalogNfc('virtual'),eq(workshops.demo,true))).orderBy(nfcTags.createdAt).limit(1);
 return row??null;
}
