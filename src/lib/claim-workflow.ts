import 'server-only';
import { and, eq, notExists } from 'drizzle-orm';
import { batches, claimRequests, db, images, members, passports, products, recognitions, reports, workshops, type Tx } from '@/db';
import { L } from './fmt';
import { notify } from './notify';
import { addEvent, settle } from './passport';
import { Oops } from './util';

const invalidPassport = () => new Oops(L('Hộ chiếu này không nhận yêu cầu hoặc liên kết xưởng không còn đúng.', 'This passport cannot take requests, or its workshop link is no longer valid.'));
/** Check the live workshop, product and batch against the locked passport. Archived
 * products remain valid for already-issued passports; scope, not visibility, is checked. */
async function scope(tx: Tx, p: typeof passports.$inferSelect) {
  const [w]=await tx.select({id:workshops.id,slug:workshops.slug,status:workshops.status}).from(workshops).where(eq(workshops.id,p.workshopId)).for('share');
  const [product]=await tx.select({workshopId:products.workshopId}).from(products).where(eq(products.id,p.productId)).for('share');
  const [batch]=await tx.select({workshopId:batches.workshopId,productId:batches.productId}).from(batches).where(eq(batches.id,p.batchId)).for('share');
  if(!w || product?.workshopId!==w.id || batch?.workshopId!==w.id || batch.productId!==p.productId) throw invalidPassport();
  return w;
}
/** The caller must supply the authenticated user's ID, never a form-supplied ID. */
export async function submitClaimRequest(input:{userId:string;code:string;imageId:string;note:string}) {
  return db.transaction(async tx=>{
    const [p]=await tx.select().from(passports).where(eq(passports.code,input.code)).for('update');
    if(!p || p.status!=='active')throw invalidPassport();
    const w=await scope(tx,p);
    if(w.status!=='approved')throw invalidPassport();
    if(p.ownerId)throw new Oops(L('Món đồ này đã có chủ. Người chủ mới chuyển được cho bạn.', 'This piece already has an owner. Only they can pass it to you.'));
    if((await tx.select({id:claimRequests.id}).from(claimRequests).where(and(eq(claimRequests.passportId,p.id),eq(claimRequests.userId,input.userId),eq(claimRequests.status,'open')))).length)throw new Oops(L('Bạn đã gửi yêu cầu cho món này. Xưởng đang xem.', 'You already sent a request for this piece. The workshop is looking at it.'));
    // Explicit private claim upload only; never repurpose a generic image,
    // unrelated private image, or recognition-retention image as evidence.
    const [photo]=await tx.select({id:images.id}).from(images).where(and(eq(images.id,input.imageId),eq(images.ownerId,input.userId),eq(images.secret,true),eq(images.claimEvidence,true),eq(images.reportEvidence,false),notExists(tx.select({id:reports.id}).from(reports).where(eq(reports.imageId,input.imageId))),notExists(tx.select({id:recognitions.id}).from(recognitions).where(eq(recognitions.imageId,input.imageId))),notExists(tx.select({id:claimRequests.id}).from(claimRequests).where(eq(claimRequests.imageId,input.imageId))))).for('update');
    if(!photo)throw new Oops(L('Ảnh bằng chứng không hợp lệ. Chọn và tải ảnh mới của bạn.', 'This evidence photo is not available. Select and upload a new photo of your own.'));
    const [claim]=await tx.insert(claimRequests).values({passportId:p.id,workshopId:w.id,userId:input.userId,imageId:photo.id,note:input.note}).returning({id:claimRequests.id});
    const staff=await tx.select({id:members.userId}).from(members).where(eq(members.workshopId,w.id));
    await notify(staff.map(r=>r.id),{title:L('Có người xin cấp lại mã sở hữu','Someone lost a claim code'),body:`${p.snapshot.product.name}, số ${p.serial}`,href:`/xuong/${w.slug}/khach-hoi?muc=ma`},tx);
    return claim.id;
  });
}
/** Defense for legacy malformed claims too; only an owned evidence image may
 * be shared with members of the actual issuing workshop, never AI feedback. */
export async function mayOpenClaimEvidence(imageId:string,ownerId:string|null,userId:string) {
  if(!ownerId)return false;
  const [r]=await db.select({id:claimRequests.id}).from(claimRequests)
    .innerJoin(passports,and(eq(passports.id,claimRequests.passportId),eq(passports.workshopId,claimRequests.workshopId)))
    .innerJoin(products,and(eq(products.id,passports.productId),eq(products.workshopId,passports.workshopId)))
    .innerJoin(batches,and(eq(batches.id,passports.batchId),eq(batches.workshopId,passports.workshopId),eq(batches.productId,passports.productId)))
    .innerJoin(members,and(eq(members.workshopId,claimRequests.workshopId),eq(members.userId,userId)))
    .where(and(eq(claimRequests.imageId,imageId),eq(claimRequests.userId,ownerId),notExists(db.select({id:reports.id}).from(reports).where(eq(reports.imageId,imageId))),notExists(db.select({id:recognitions.id}).from(recognitions).where(eq(recognitions.imageId,imageId))))).limit(1);
  return !!r;
}

/** The caller has passed actWorkshop; recheck current membership/scope while
 * holding the passport lock, before applying any approval or rejection. */
export async function decideClaimRequest(input:{requestId:string;workshopId:string;actorId:string;yes:boolean;note:string}) {
  return db.transaction(async tx=>{
    // Match the lock order used when a buyer claims/transfers a passport:
    // passport first, then request. A stale request is re-read under lock.
    const [ref]=await tx.select({passportId:claimRequests.passportId}).from(claimRequests).where(and(eq(claimRequests.id,input.requestId),eq(claimRequests.workshopId,input.workshopId)));
    if(!ref)throw new Oops(L('Không tìm thấy yêu cầu ở xưởng này.', 'This request does not belong to this workshop.'));
    const [p]=await tx.select().from(passports).where(eq(passports.id,ref.passportId)).for('update');
    if(!p||p.workshopId!==input.workshopId)throw invalidPassport();
    const w=await scope(tx,p);
    const [member]=await tx.select({id:members.userId}).from(members).where(and(eq(members.workshopId,w.id),eq(members.userId,input.actorId))).for('share');
    if(!member||w.status!=='approved')throw new Oops(L('Bạn hoặc xưởng không còn quyền xử lý yêu cầu này.', 'You or the workshop can no longer handle this request.'));
    const [r]=await tx.select().from(claimRequests).where(and(eq(claimRequests.id,input.requestId),eq(claimRequests.workshopId,w.id),eq(claimRequests.passportId,p.id),eq(claimRequests.status,'open'))).for('update');
    if(!r)throw new Oops(L('Yêu cầu này đã được xử lý.', 'This request was already handled.'));
    if(input.yes){
      if(p.status!=='active')throw new Oops(L('Hộ chiếu đã bị thu hồi. Không thể xác nhận đứng tên.', 'This passport was recalled and cannot be registered.'));
      if(p.ownerId)throw new Oops(L('Món đồ này vừa có chủ khác.', 'Someone else just registered this piece.'));
      const [photo]=r.imageId?await tx.select({id:images.id}).from(images).where(and(eq(images.id,r.imageId),eq(images.ownerId,r.userId),eq(images.secret,true),eq(images.reportEvidence,false),notExists(tx.select({id:reports.id}).from(reports).where(eq(reports.imageId,r.imageId))),notExists(tx.select({id:recognitions.id}).from(recognitions).where(eq(recognitions.imageId,r.imageId))))).for('share'):[];
      if(!photo)throw new Oops(L('Ảnh bằng chứng không còn hợp lệ. Từ chối yêu cầu để khách gửi ảnh mới.', 'The evidence photo is no longer valid. Decline this request so the customer can submit a new photo.'));
    }
    await tx.update(claimRequests).set({status:input.yes?'approved':'rejected',answer:input.note,decidedAt:new Date()}).where(eq(claimRequests.id,r.id));
    if(input.yes){
      await tx.update(passports).set({ownerId:r.userId,claimedAt:new Date()}).where(eq(passports.id,p.id));
      await addEvent(tx,p,'claimed','Xưởng xác nhận, không dùng mã',input.actorId);
      await settle(tx,p.id,r.userId,p.code);
    }
    await notify([r.userId],{title:input.yes?L(`${p.snapshot.product.name} đã đứng tên bạn`,`${p.snapshot.product.nameEn||p.snapshot.product.name} is now in your name`):L('Xưởng chưa xác nhận được','The workshop could not confirm'),body:input.note,href:`/p/${p.code}`},tx);
  });
}
