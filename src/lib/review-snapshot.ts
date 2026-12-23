import { sha } from './util';
import type { workshops, products, posts } from '@/db';
type W = typeof workshops.$inferSelect;
type P = typeof products.$inferSelect;
type A = typeof posts.$inferSelect;

// PostgreSQL jsonb may return object keys in a different order. Preserve array
// order and normalise nested object keys and dates before hashing.
function canonical(v: unknown): unknown {
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)]));
  return v;
}
function digest<T extends object>(kind:string, row:T, fields:readonly (keyof T)[], extra:unknown=null) {
  return sha(JSON.stringify(canonical([kind,fields.map(k=>[k,row[k]]),extra])));
}
export const WORKSHOP_REVIEWED = ['name','craft','villageId','founded','tagline','taglineEn','about','aboutEn','heritage','heritageEn','timeline'] as const;
const WORKSHOP_FIELDS = ['id','slug','ownerId','status','reviewNote','pending',...WORKSHOP_REVIEWED,'gallery','coverId','hours','hoursEn','website','facebook','visits','visitNote','visitNoteEn','address','province','phone','demo'] as const satisfies readonly (keyof W)[];
const PRODUCT_FIELDS=['id','workshopId','artisanId','slug','name','nameEn','craft','summary','summaryEn','story','storyEn','materials','materialsEn','technique','techniqueEn','pattern','patternEn','source','sourceEn','origin','originEn','usage','usageEn','ocop','dimensions','dimensionsEn','weight','care','careEn','makingDays','steps','stepsEn','price','stock','forSale','status','reviewNote','submittedAt','publishedAt','updatedAt'] as const satisfies readonly (keyof P)[];
const POST_FIELDS=['id','slug','kind','authorId','workshopId','villageId','craft','title','titleEn','excerpt','excerptEn','body','bodyEn','coverId','tags','status','reviewNote','featured','demo','publishedAt','updatedAt'] as const satisfies readonly (keyof A)[];
export const workshopSeen=(w:W)=>digest('workshop-review-v1',w,WORKSHOP_FIELDS);
export const productSeen=(p:P,images:readonly {imageId:string;position:number}[])=>digest('product-review-v1',p,PRODUCT_FIELDS,images.map(i=>[i.position,i.imageId] as const).sort((a,b)=>a[0]-b[0]||a[1].localeCompare(b[1])));
export const postSeen=(p:A)=>digest('post-review-v1',p,POST_FIELDS);
