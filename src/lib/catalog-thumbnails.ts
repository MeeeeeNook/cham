import 'server-only';
import { and, eq, exists, inArray, isNotNull, notExists, or, sql } from 'drizzle-orm';
import { claimRequests, db, images, imageThumbnails, members, productImages, products, recognitions, reports, users, workshops } from '@/db';

// A product association alone does not make claim/report/recognition material
// public. Explicit source ownership and publication must hold at every read.
export const ordinaryThumbnailSource = () => and(
  eq(images.secret,false), eq(images.claimEvidence,false), eq(images.reportEvidence,false),
  isNotNull(images.bytes),
  notExists(db.select({id:claimRequests.id}).from(claimRequests).where(eq(claimRequests.imageId,images.id))),
  notExists(db.select({id:reports.id}).from(reports).where(eq(reports.imageId,images.id))),
  notExists(db.select({id:recognitions.id}).from(recognitions).where(eq(recognitions.imageId,images.id))),
);
export const publishedThumbnailProduct = () => and(
  eq(products.status,'active'), isNotNull(products.publishedAt), eq(workshops.status,'approved'),
  eq(productImages.position,0), // only the catalog's lead photo; no gallery derivatives
  or(eq(images.ownerId,workshops.ownerId), exists(db.select({id:members.userId}).from(members).where(and(eq(members.workshopId,workshops.id),eq(members.userId,images.ownerId))))),
);
export const linkedPublicProduct = (demoOnly=false) => exists(db.select({id:productImages.productId}).from(productImages)
  .innerJoin(products,eq(products.id,productImages.productId))
  .innerJoin(workshops,eq(workshops.id,products.workshopId))
  .where(and(eq(productImages.imageId,images.id),publishedThumbnailProduct(),demoOnly?and(eq(workshops.demo,true),exists(db.select({id:users.id}).from(users).where(and(eq(users.id,images.ownerId),eq(users.demo,true))))):undefined)));
const unchanged = () => eq(imageThumbnails.sourceHash,sql<string>`encode(sha256(${images.bytes}),'hex')`);
export const thumbnailsEnabled = () => process.env.CHAM_CARD_THUMBNAILS !== '0';

function eligibleVariants(){
  return db.select({productId:productImages.productId,imageId:images.id,etag:imageThumbnails.etag})
    .from(productImages).innerJoin(products,eq(products.id,productImages.productId))
    .innerJoin(workshops,eq(workshops.id,products.workshopId))
    .innerJoin(images,eq(images.id,productImages.imageId))
    .innerJoin(imageThumbnails,eq(imageThumbnails.imageId,images.id));
}

/** Batched metadata only; never fetch either full source or derivative bytes
 * into the page's server-component payload. Missing or ineligible: no variant URL. */
export async function catalogThumbnailIds(productIds:string[]){
  if (!thumbnailsEnabled() || !productIds.length) return new Set<string>();
  const rows=await eligibleVariants().where(and(inArray(productImages.productId,productIds),ordinaryThumbnailSource(),publishedThumbnailProduct(),unchanged()));
  return new Set(rows.map(r=>`${r.productId}/${r.imageId}`));
}

export async function catalogThumbnail(productId:string,imageId:string){
  if(!thumbnailsEnabled())return null;
  const [r]=await db.select({bytes:imageThumbnails.bytes,etag:imageThumbnails.etag})
    .from(productImages).innerJoin(products,eq(products.id,productImages.productId))
    .innerJoin(workshops,eq(workshops.id,products.workshopId))
    .innerJoin(images,eq(images.id,productImages.imageId))
    .innerJoin(imageThumbnails,eq(imageThumbnails.imageId,images.id))
    .where(and(eq(products.id,productId),eq(images.id,imageId),ordinaryThumbnailSource(),publishedThumbnailProduct(),unchanged())).limit(1);
  return r??null;
}
