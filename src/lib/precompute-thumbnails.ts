import 'server-only';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { and, asc, eq, gt, inArray, notExists, sql } from 'drizzle-orm';
import { db, images, imageThumbnails } from '@/db';
import { linkedPublicProduct, ordinaryThumbnailSource } from './catalog-thumbnails';
const sha=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');

/** Fixed, bounded transform; never called in request handlers.
 * Preserve aspect ratio for card-scale display, no metadata or original
 * mutation. Return null for invalid, oversized or poor savings. */
export async function makeCatalogThumbnail(bytes:Buffer){
  if(bytes.length<1024||bytes.length>1_500_000)return null;
  try{
    const img=sharp(bytes,{limitInputPixels:4_000_000,failOn:'error',animated:false});
    const meta=await img.metadata();
    if(!['jpeg','png','webp'].includes(meta.format??'')||(meta.pages??1)>1||!meta.width||!meta.height)return null;
    const result=await img.rotate().resize({width:640,height:640,fit:'inside',withoutEnlargement:true}).webp({quality:84,effort:3}).toBuffer({resolveWithObject:true});
    if(result.data.length>160_000||result.data.length>=bytes.length*.85)return null;
    // Very narrow images would look blurry when cropped square; retain full source.
    if(Math.min(result.info.width,result.info.height)<560)return null;
    return {bytes:result.data,sourceHash:sha(bytes),etag:sha(result.data),width:result.info.width,height:result.info.height};
  }catch{return null;}
}
export async function precomputeCatalogThumbnails({limit,after,apply,demoOnly=false}:{limit:number;after?:string;apply:boolean;demoOnly?:boolean}){
  if(!Number.isInteger(limit)||limit<1||limit>100)throw new Error('limit must be 1–100');
  const rows=await db.select({id:images.id,bytes:images.bytes}).from(images)
    .where(and(ordinaryThumbnailSource(),linkedPublicProduct(demoOnly),inArray(images.mime,['image/jpeg','image/png','image/webp']),
      sql`octet_length(${images.bytes}) between 1024 and 1500000`,
      notExists(db.select({id:imageThumbnails.imageId}).from(imageThumbnails).where(and(eq(imageThumbnails.imageId,images.id),eq(imageThumbnails.sourceHash,sql<string>`encode(sha256(${images.bytes}),'hex')`)))),
      after?gt(images.id,after):undefined)).orderBy(asc(images.id)).limit(limit);
  let ready=0,inserted=0,sourceBytes=0,thumbnailBytes=0,skipped=0;
  for(const row of rows){
    if(!row.bytes){skipped++;continue;}
    const thumb=await makeCatalogThumbnail(row.bytes);
    if(!thumb){skipped++;continue;}
    ready++;sourceBytes+=row.bytes.length;thumbnailBytes+=thumb.bytes.length;
    if(!apply)continue;
    const written=await db.transaction(async tx=>{
      // Lock source before fresh eligibility/hash check. No network,
      // no R2 fetch, no transform after validation, no original changes.
      const [locked]=await tx.select({id:images.id}).from(images).where(eq(images.id,row.id)).for('update');
      if(!locked)return false;
      const [eligible]=await tx.select({id:images.id}).from(images).where(and(eq(images.id,row.id),ordinaryThumbnailSource(),linkedPublicProduct(demoOnly),eq(sql<string>`encode(sha256(${images.bytes}),'hex')`,thumb.sourceHash)));
      if(!eligible)return false;
      await tx.insert(imageThumbnails).values({imageId:row.id,...thumb}).onConflictDoUpdate({target:imageThumbnails.imageId,set:thumb});
      return true;
    });
    if(written)inserted++;
  }
  return {examined:rows.length,ready,inserted,sourceBytes,thumbnailBytes,skipped,next:rows.length===limit?rows.at(-1)!.id:null};
}
/** Safe seed hook: no preview, real content, remote fetch, or user credentials.
 * Existing matching variants are skipped; missing/failed ones fall back to
 * originals. One bounded batch only, never an unbounded backfill. */
export function seedDemoCatalogThumbnails(env:Record<string,string|undefined> = process.env) {
  if(env.VERCEL_ENV==='preview'||env.SEED_DEMO_THUMBNAILS==='0'||env.CHAM_CARD_THUMBNAILS==='0')return Promise.resolve(null);
  return precomputeCatalogThumbnails({limit:100,apply:true,demoOnly:true});
}
