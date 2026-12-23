import 'server-only';
import { sql } from 'drizzle-orm';
import { db, type Tx, users, workshops, settings } from '@/db';
import { and, eq, inArray } from 'drizzle-orm';
import { log } from './audit';
import { isRealAdmin } from './admin-role';
import { DEMO_GUIDE_AUTHOR } from './demo-guides';
import { SHOPS } from './demo-data';
import { ORIGINAL_EDITORIAL_MARKER } from './demo';
import { Oops, sha, slugify } from './util';

// Legacy seed's anonymous records precede a provenance field; match the complete
// known fixture, not an email suffix or an assumption that all demo-shop visitors are fake.
const legacy = SHOPS.flatMap((s,i)=>s.qa.map(([,message,reply,name],k)=>({slug:slugify(s.name),name,message,reply,contact:'',offset_days:51-i+k,tolerance_seconds:1})));
legacy.push(
  {slug:slugify(SHOPS[0].name),name:'Lớp 7A2',message:'Lớp em có 24 bạn muốn đến xem làm gốm và nặn thử ạ.',reply:'',contact:'xemthu@cham.test',offset_days:60,tolerance_seconds:300},
  {slug:slugify(SHOPS[0].name),name:'Thu',message:'Bình này có cỡ nhỏ hơn để bàn làm việc không ạ?',reply:'',contact:'xemthu@cham.test',offset_days:60,tolerance_seconds:300},
);
type Target = { kind:string; key:string; label:string|null };
export type DemoPreview = { has:boolean; signature:string; counts:Record<string,number>; blockers:Record<string,number>; targets:{kind:string;label:string}[] };
const scope = sql`WITH
 editorial_identity AS (SELECT u.id FROM cham.users u WHERE u.demo AND u.locked AND u.guest AND u.role='user' AND u.email=${DEMO_GUIDE_AUTHOR.email} AND u.name=${DEMO_GUIDE_AUTHOR.name}),
 protected_posts AS (SELECT a.id,a.author_id FROM cham.posts a WHERE a.author_id IN (SELECT id FROM editorial_identity) AND a.workshop_id IS NULL),
 protected_author AS (SELECT id FROM editorial_identity WHERE EXISTS(SELECT 1 FROM protected_posts WHERE author_id=editorial_identity.id)),
 du AS (SELECT * FROM cham.users WHERE demo AND id NOT IN (SELECT id FROM protected_author)),
 dw AS (SELECT * FROM cham.workshops WHERE demo),
 dp AS (SELECT * FROM cham.products WHERE workshop_id IN (SELECT id FROM dw)),
 dh AS (SELECT * FROM cham.passports WHERE workshop_id IN (SELECT id FROM dw) OR product_id IN (SELECT id FROM dp)),
 da AS (SELECT * FROM cham.posts WHERE id NOT IN (SELECT id FROM protected_posts) AND (demo OR workshop_id IN (SELECT id FROM dw) OR author_id IN (SELECT id FROM du))),
 dc AS (SELECT * FROM cham.collections WHERE user_id IN (SELECT id FROM du)),
 dor AS (SELECT * FROM cham.orders WHERE workshop_id IN (SELECT id FROM dw)),
 ds AS (SELECT * FROM cham.subscriptions WHERE workshop_id IN (SELECT id FROM dw)),
 di AS (SELECT * FROM cham.inquiries WHERE workshop_id IN (SELECT id FROM dw)),
 known_legacy AS (SELECT x.* FROM jsonb_to_recordset(${JSON.stringify(legacy)}::jsonb) x(slug text,name text,message text,reply text,contact text,offset_days int,tolerance_seconds int)),
 candidate_images AS (SELECT id FROM cham.images WHERE owner_id IN (SELECT id FROM du)),
 surviving_refs AS (
   SELECT to_jsonb(w)::text AS body FROM cham.workshops w WHERE NOT demo
   UNION ALL SELECT to_jsonb(p)::text FROM cham.products p WHERE id NOT IN (SELECT id FROM dp)
   UNION ALL SELECT to_jsonb(p)::text FROM cham.passports p WHERE id NOT IN (SELECT id FROM dh)
   UNION ALL SELECT to_jsonb(a)::text FROM cham.artisans a WHERE workshop_id NOT IN (SELECT id FROM dw)
   UNION ALL SELECT to_jsonb(a)::text FROM cham.posts a WHERE id NOT IN (SELECT id FROM da)
   UNION ALL SELECT to_jsonb(a)::text FROM cham.comments a WHERE user_id NOT IN (SELECT id FROM du) AND post_id NOT IN (SELECT id FROM da)
   UNION ALL SELECT to_jsonb(a)::text FROM cham.product_images a WHERE product_id NOT IN (SELECT id FROM dp)
   UNION ALL SELECT to_jsonb(a)::text FROM cham.claim_requests a WHERE workshop_id NOT IN (SELECT id FROM dw)
   UNION ALL SELECT to_jsonb(a)::text FROM cham.reports a WHERE reporter_id IS NULL OR reporter_id NOT IN (SELECT id FROM du)
   UNION ALL SELECT to_jsonb(a)::text FROM cham.recognitions a WHERE user_id IS NULL OR user_id NOT IN (SELECT id FROM du)
 ),
 keep_images AS (SELECT id FROM candidate_images WHERE EXISTS(SELECT 1 FROM surviving_refs WHERE strpos(lower(body),candidate_images.id::text)>0)),
 del_images AS (SELECT id FROM candidate_images WHERE id NOT IN (SELECT id FROM keep_images))
`;
async function rows(tx: Tx | typeof db): Promise<Target[]> {
 const result=await tx.execute<Target>(sql`${scope}
 SELECT 'accounts' kind,id::text key,name label FROM du
 UNION ALL SELECT 'shops',id::text,name FROM dw
 UNION ALL SELECT 'products',id::text,name FROM dp
 UNION ALL SELECT 'passports',id::text,NULL FROM dh
 UNION ALL SELECT 'posts',id::text,title FROM da
 UNION ALL SELECT 'collections',id::text,name FROM dc
 UNION ALL SELECT 'inquiries',id::text,NULL FROM di
 UNION ALL SELECT 'orders',id::text,NULL FROM dor
 UNION ALL SELECT 'images',id::text,NULL FROM del_images
 UNION ALL SELECT 'imagesRetained',id::text,NULL FROM keep_images
 UNION ALL SELECT 'editorialRetained',id::text,title FROM cham.posts WHERE id IN (SELECT id FROM protected_posts) OR (NOT demo AND workshop_id IS NULL AND author_id IS NULL)
 UNION ALL SELECT 'editorialAccountsRetained',id::text,NULL FROM protected_author
 UNION ALL SELECT 'comments',id::text,NULL FROM cham.comments WHERE user_id IN(SELECT id FROM du) OR post_id IN(SELECT id FROM da)
 UNION ALL SELECT 'reactions',post_id::text||user_id::text||kind,NULL FROM cham.reactions WHERE user_id IN(SELECT id FROM du) OR post_id IN(SELECT id FROM da)
 UNION ALL SELECT 'follows',user_id::text||workshop_id::text,NULL FROM cham.follows WHERE user_id IN(SELECT id FROM du) OR workshop_id IN(SELECT id FROM dw)
 UNION ALL SELECT 'favorites',user_id::text||product_id::text,NULL FROM cham.favorites WHERE user_id IN(SELECT id FROM du) OR product_id IN(SELECT id FROM dp)
 UNION ALL SELECT 'collectionItems',collection_id::text||product_id::text,NULL FROM cham.collection_items WHERE collection_id IN(SELECT id FROM dc) OR product_id IN(SELECT id FROM dp)
 UNION ALL SELECT 'claimRequests',id::text,NULL FROM cham.claim_requests WHERE workshop_id IN(SELECT id FROM dw) OR passport_id IN(SELECT id FROM dh) OR user_id IN(SELECT id FROM du)
 UNION ALL SELECT 'transfers',id,NULL FROM cham.transfers WHERE passport_id IN(SELECT id FROM dh) OR from_user IN(SELECT id FROM du)
 UNION ALL SELECT 'reports',id::text,NULL FROM cham.reports WHERE reporter_id IN(SELECT id FROM du)
 UNION ALL SELECT 'recognitions',id::text,NULL FROM cham.recognitions WHERE user_id IN(SELECT id FROM du)
 UNION ALL SELECT 'members',workshop_id::text||user_id::text,NULL FROM cham.workshop_members WHERE workshop_id IN(SELECT id FROM dw) OR user_id IN(SELECT id FROM du)
 UNION ALL SELECT 'artisans',id::text,NULL FROM cham.artisans WHERE workshop_id IN(SELECT id FROM dw)
 UNION ALL SELECT 'batches',id::text,NULL FROM cham.batches WHERE workshop_id IN(SELECT id FROM dw)
 UNION ALL SELECT 'scans',id::text,NULL FROM cham.scans WHERE workshop_id IN(SELECT id FROM dw) OR passport_id IN(SELECT id FROM dh)
 UNION ALL SELECT 'passportEvents',id::text,NULL FROM cham.passport_events WHERE passport_id IN(SELECT id FROM dh)
 UNION ALL SELECT 'virtualTags',uid,NULL FROM cham.nfc_tags WHERE virtual AND (workshop_id IN(SELECT id FROM dw) OR passport_id IN(SELECT id FROM dh))
 UNION ALL SELECT 'subscriptions',id::text,NULL FROM ds
 UNION ALL SELECT 'sessions',id,NULL FROM cham.sessions WHERE user_id IN(SELECT id FROM du)
 UNION ALL SELECT 'resets',id,NULL FROM cham.password_resets WHERE user_id IN(SELECT id FROM du)
 UNION ALL SELECT 'notifications',id::text,NULL FROM cham.notifications WHERE user_id IN(SELECT id FROM du)
 UNION ALL SELECT 'invites',id,NULL FROM cham.invites WHERE workshop_id IN(SELECT id FROM dw)
 UNION ALL SELECT 'reviews',id::text,NULL FROM cham.reviews WHERE user_id IN(SELECT id FROM du) OR product_id IN(SELECT id FROM dp) OR order_id IN(SELECT id FROM dor)
 UNION ALL SELECT 'cartItems',user_id::text||product_id::text,NULL FROM cham.cart_items WHERE user_id IN(SELECT id FROM du) OR product_id IN(SELECT id FROM dp)
 UNION ALL SELECT 'orderItems',id::text,NULL FROM cham.order_items WHERE order_id IN(SELECT id FROM dor)
 UNION ALL SELECT 'productImages',product_id::text||image_id::text,NULL FROM cham.product_images WHERE product_id IN(SELECT id FROM dp)
 UNION ALL SELECT '!admin',id::text,NULL FROM du WHERE role<>'user'
 UNION ALL SELECT '!workshopOwner',id::text,NULL FROM dw WHERE owner_id NOT IN(SELECT id FROM du)
 UNION ALL SELECT '!workshopOwner',id::text,NULL FROM cham.workshops WHERE NOT demo AND owner_id IN(SELECT id FROM du)
 UNION ALL SELECT '!workshopMember',workshop_id::text||user_id::text,NULL FROM cham.workshop_members WHERE (workshop_id IN(SELECT id FROM dw)) <> (user_id IN(SELECT id FROM du))
 UNION ALL SELECT '!villageManager',user_id::text,NULL FROM cham.village_managers WHERE user_id IN(SELECT id FROM du)
 UNION ALL SELECT '!invite',id,NULL FROM cham.invites WHERE used_by IS NOT NULL AND ((workshop_id IN(SELECT id FROM dw))<>(used_by IN(SELECT id FROM du)))
 UNION ALL SELECT '!productArtisanMismatch',id::text,NULL FROM cham.products WHERE workshop_id NOT IN(SELECT id FROM dw) AND artisan_id IN(SELECT id FROM cham.artisans WHERE workshop_id IN(SELECT id FROM dw))
 UNION ALL SELECT '!passportMismatch',id::text,NULL FROM cham.passports WHERE (workshop_id IN(SELECT id FROM dw))<>(product_id IN(SELECT id FROM dp))
 UNION ALL SELECT '!batchMismatch',id::text,NULL FROM cham.batches WHERE (workshop_id IN(SELECT id FROM dw))<>(product_id IN(SELECT id FROM dp))
 UNION ALL SELECT '!scanMismatch',id::text,NULL FROM cham.scans WHERE (workshop_id IN(SELECT id FROM dw))<>(passport_id IN(SELECT id FROM dh))
 UNION ALL SELECT '!claimMismatch',id::text,NULL FROM cham.claim_requests WHERE (workshop_id IN(SELECT id FROM dw))<>(passport_id IN(SELECT id FROM dh))
 UNION ALL SELECT '!orderItemMismatch',id::text,NULL FROM cham.order_items WHERE product_id IS NOT NULL AND (product_id IN(SELECT id FROM dp))<>(order_id IN(SELECT id FROM dor))
 UNION ALL SELECT '!passportOrderMismatch',id::text,NULL FROM cham.passports WHERE order_item_id IS NOT NULL AND (id IN(SELECT id FROM dh))<>(order_item_id IN(SELECT id FROM cham.order_items WHERE order_id IN(SELECT id FROM dor)))
 UNION ALL SELECT '!reviewMismatch',id::text,NULL FROM cham.reviews WHERE (product_id IN(SELECT id FROM dp))<>(order_id IN(SELECT id FROM dor))
 UNION ALL SELECT '!inquiryProductMismatch',id::text,NULL FROM cham.inquiries WHERE product_id IS NOT NULL AND (product_id IN(SELECT id FROM dp))<>(workshop_id IN(SELECT id FROM dw))
 UNION ALL SELECT '!passportOwner',id::text,NULL FROM cham.passports WHERE owner_id IS NOT NULL AND ((id IN(SELECT id FROM dh))<>(owner_id IN(SELECT id FROM du)))
 UNION ALL SELECT '!passportHistory',id::text,NULL FROM cham.passport_events WHERE actor_id IS NOT NULL AND ((passport_id NOT IN(SELECT id FROM dh) AND actor_id IN(SELECT id FROM du)) OR (passport_id IN(SELECT id FROM dh) AND actor_id NOT IN(SELECT id FROM du) AND type IN('claimed','transferred')))
 UNION ALL SELECT '!claim',id::text,NULL FROM cham.claim_requests WHERE ((passport_id IN(SELECT id FROM dh) OR workshop_id IN(SELECT id FROM dw))<>(user_id IN(SELECT id FROM du)))
 UNION ALL SELECT '!transfer',id,NULL FROM cham.transfers WHERE (passport_id IN(SELECT id FROM dh))<>(from_user IN(SELECT id FROM du))
 UNION ALL SELECT '!post',id::text,NULL FROM da WHERE workshop_id IS NOT NULL AND workshop_id NOT IN(SELECT id FROM dw) OR (author_id IS NOT NULL AND author_id NOT IN(SELECT id FROM du) AND author_id NOT IN(SELECT id FROM protected_author) AND author_id NOT IN(SELECT id FROM cham.users WHERE role='admin'))
 UNION ALL SELECT '!comment',id::text,NULL FROM cham.comments WHERE post_id IN(SELECT id FROM da) AND user_id NOT IN(SELECT id FROM du)
 UNION ALL SELECT '!reaction',post_id::text||user_id::text||kind,NULL FROM cham.reactions WHERE post_id IN(SELECT id FROM da) AND user_id NOT IN(SELECT id FROM du)
 UNION ALL SELECT '!follow',user_id::text||workshop_id::text,NULL FROM cham.follows WHERE workshop_id IN(SELECT id FROM dw) AND user_id NOT IN(SELECT id FROM du)
 UNION ALL SELECT '!favorite',user_id::text||product_id::text,NULL FROM cham.favorites WHERE product_id IN(SELECT id FROM dp) AND user_id NOT IN(SELECT id FROM du)
 UNION ALL SELECT '!collectionItem',collection_id::text||product_id::text,NULL FROM cham.collection_items WHERE product_id IN(SELECT id FROM dp) AND collection_id NOT IN(SELECT id FROM dc)
 UNION ALL SELECT '!cart',user_id::text||product_id::text,NULL FROM cham.cart_items WHERE product_id IN(SELECT id FROM dp) AND user_id NOT IN(SELECT id FROM du)
 UNION ALL SELECT '!order',id::text,NULL FROM cham.orders WHERE (workshop_id IN(SELECT id FROM dw))<>(buyer_id IN(SELECT id FROM du))
 UNION ALL SELECT '!review',id::text,NULL FROM cham.reviews WHERE ((product_id IN(SELECT id FROM dp) OR order_id IN(SELECT id FROM dor))<>(user_id IN(SELECT id FROM du)))
 UNION ALL SELECT '!payment',id,NULL FROM cham.payments WHERE subscription_id IN(SELECT id FROM ds)
 UNION ALL SELECT '!batchActor',id::text,NULL FROM cham.batches WHERE workshop_id NOT IN(SELECT id FROM dw) AND created_by IN(SELECT id FROM du)
 UNION ALL SELECT '!physicalTag',uid,NULL FROM cham.nfc_tags WHERE NOT virtual AND (workshop_id IN(SELECT id FROM dw) OR passport_id IN(SELECT id FROM dh))
 UNION ALL SELECT '!tagMismatch',uid,NULL FROM cham.nfc_tags WHERE passport_id IS NOT NULL AND workshop_id IS NOT NULL AND (passport_id IN(SELECT id FROM dh))<>(workshop_id IN(SELECT id FROM dw))
 UNION ALL SELECT '!inquiry',i.id::text,NULL FROM cham.inquiries i WHERE
 (i.workshop_id NOT IN(SELECT id FROM dw) AND i.user_id IN(SELECT id FROM du)) OR
 (i.workshop_id IN(SELECT id FROM dw) AND (i.user_id IS NOT NULL AND i.user_id NOT IN(SELECT id FROM du)
 OR (i.user_id IS NULL AND NOT EXISTS(SELECT 1 FROM known_legacy k JOIN dw w ON w.slug=k.slug WHERE w.id=i.workshop_id AND k.name=i.name AND k.message=i.message AND k.reply=i.reply AND k.contact=i.contact AND abs(extract(epoch from (i.created_at-w.created_at))-86400*k.offset_days)<=k.tolerance_seconds AND (SELECT count(*) FROM cham.inquiries duplicate WHERE duplicate.workshop_id=i.workshop_id AND duplicate.name=i.name AND duplicate.message=i.message AND duplicate.reply=i.reply AND duplicate.contact=i.contact AND duplicate.user_id IS NULL)=1))))
 UNION ALL SELECT '!guestMail',inquiry_id::text,NULL FROM cham.guest_reply_mail WHERE inquiry_id IN(SELECT id FROM di)
 UNION ALL SELECT '!report',id::text,NULL FROM cham.reports WHERE
 ((workshop_id IN(SELECT id FROM dw) OR passport_id IN(SELECT id FROM dh)) AND (reporter_id IS NULL OR reporter_id NOT IN(SELECT id FROM du)))
 OR (reporter_id IN(SELECT id FROM du) AND ((workshop_id IS NOT NULL AND workshop_id NOT IN(SELECT id FROM dw)) OR (passport_id IS NOT NULL AND passport_id NOT IN(SELECT id FROM dh))))
 ORDER BY kind,key`);
 return result.rows;
}
function project(list:Target[]): DemoPreview {
 const counts:Record<string,number>={},blockers:Record<string,number>={};
 const targets:DemoPreview['targets']=[];
 for(const r of list){
   if(r.kind.startsWith('!')){const k=r.kind.slice(1);blockers[k]=(blockers[k]??0)+1;continue;}
   counts[r.kind]=(counts[r.kind]??0)+1;
   if(r.label!==null && ['accounts','shops','products','posts','collections'].includes(r.kind))targets.push({kind:r.kind,label:r.label});
 }
 const signature=sha(JSON.stringify(list));
 return {has:['accounts','shops','posts'].some(k=>!!counts[k]),signature,counts,blockers,targets:Object.keys(blockers).length?[]:targets};
}
export async function previewDemoCleanup():Promise<DemoPreview>{return db.transaction(async tx=>{await tx.execute(sql`SET LOCAL statement_timeout='10s'`);return project(await rows(tx));});}
export async function executeDemoCleanup(signature:string,actorId:string){
 return db.transaction(async tx=>{
  await tx.execute(sql`SET LOCAL lock_timeout='3s'`);
  await tx.execute(sql`SET LOCAL statement_timeout='20s'`);
  // Serialize only the tables implicated in the preview and cascades; short,
  // bounded waits so an active app is not held behind a background cleanup.
  await tx.execute(sql`LOCK TABLE cham.users,cham.workshops,cham.products,cham.passports,cham.posts,cham.collections,cham.orders,cham.images,cham.comments,cham.reactions,cham.follows,cham.favorites,cham.collection_items,cham.claim_requests,cham.transfers,cham.reports,cham.recognitions,cham.workshop_members,cham.village_managers,cham.artisans,cham.batches,cham.scans,cham.passport_events,cham.nfc_tags,cham.subscriptions,cham.payments,cham.sessions,cham.password_resets,cham.notifications,cham.invites,cham.reviews,cham.cart_items,cham.order_items,cham.product_images,cham.inquiries,cham.guest_reply_mail IN SHARE ROW EXCLUSIVE MODE`);
  const [actor]=await tx.select({role:users.role,locked:users.locked,demo:users.demo,guest:users.guest}).from(users).where(eq(users.id,actorId));
  if(!isRealAdmin(actor))throw new Oops('Chỉ quản trị viên thật đang hoạt động mới được xóa dữ liệu minh họa.');
  const current=await rows(tx), plan=project(current);
  if(!plan.has)throw new Oops('Không còn dữ liệu minh họa để xóa.');
  if(plan.signature!==signature)throw new Oops('Dữ liệu đã thay đổi. Tải lại trang để xem trước phạm vi mới; chưa xóa gì.');
  if(Object.keys(plan.blockers).length)throw new Oops('Có liên kết với dữ liệu thật hoặc chưa rõ nguồn gốc. Chưa xóa gì.');
  // A legacy manually seeded fixture may have no permanent editorial marker.
  // Once its canonical demo workshops are deliberately removed, do not revive
  // original editorial guides on a later manual reseed, even if all were deleted.
  const [base]=await tx.select({id:workshops.id}).from(workshops).where(and(eq(workshops.demo,true),inArray(workshops.slug,SHOPS.map(s=>slugify(s.name))))).limit(1);
  if(base) await tx.insert(settings).values({key:ORIGINAL_EDITORIAL_MARKER,value:'legacy-original-release-preserved'}).onConflictDoNothing();
  // Retained images can be safely orphaned by ON DELETE SET NULL, not removed.
  const ids=(kind:string)=>current.filter(r=>r.kind===kind).map(r=>r.key);
  const remove=async(table:string,kind:string,column='id')=>{
    const selected=ids(kind);if(!selected.length)return;
    // Identifiers are fixed literals from this module, never caller input; bind every value.
    await tx.execute(sql`DELETE FROM ${sql.raw('cham.'+table)} WHERE ${sql.raw(column)}::text IN (${sql.join(selected.map(id=>sql`${id}`),sql`,`)})`);
  };
  await remove('reports','reports');await remove('recognitions','recognitions');
  await remove('posts','posts');await remove('orders','orders');await remove('nfc_tags','virtualTags','uid');
  await remove('workshops','shops');await remove('images','images');await remove('users','accounts');
  await log(actorId,'Xóa dữ liệu minh họa',JSON.stringify(plan.counts),{},tx);
  return plan.counts;
 });
}
