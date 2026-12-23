import 'server-only';
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { claimRequests, db, inquiries, type Tx } from '@/db';
import { L } from './fmt';
import { notify } from './notify';
import { Oops } from './util';
export const INBOX_PAGE_SIZE=30;
export type InboxTab='new'|'done'|'claims';
export function inboxPage(raw:string,total:number){
 const requested=/^\d+$/.test(raw)?Number(raw):1;
 const pages=Math.max(1,Math.ceil(total/INBOX_PAGE_SIZE));
 const page=Math.max(1,Math.min(pages,Number.isSafeInteger(requested)?requested:1));
 return {page,pages,offset:(page-1)*INBOX_PAGE_SIZE,more:page<pages};
}
const inquiryScope=(workshopId:string,guest:boolean)=>and(eq(inquiries.workshopId,workshopId),guest?eq(inquiries.contact,'xemthu@cham.test'):undefined);
export const inquiryTabScope=(workshopId:string,guest:boolean,tab:'new'|'done')=>and(
 inquiryScope(workshopId,guest),
 tab==='done'?inArray(inquiries.status,['answered','closed']):eq(inquiries.status,'new'),
);
const claimScope=(workshopId:string,guest:boolean)=>and(eq(claimRequests.workshopId,workshopId),guest?sql`false`:undefined);
export async function loadWorkshopInbox(workshopId:string,guest:boolean,tab:InboxTab,rawPage:string){
 // One repeatable-read snapshot keeps tab counts and displayed rows consistent
 // even if a second staff member processes work during this request.
 return db.transaction(async tx=>{
  await tx.execute(sql`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`);
  const newScope=inquiryTabScope(workshopId,guest,'new'),doneScope=inquiryTabScope(workshopId,guest,'done'),claims=claimScope(workshopId,guest);
  const [i]=await tx.select({
   new:sql<number>`count(*) filter(where ${inquiries.status}='new')`.mapWith(Number),
   done:sql<number>`count(*) filter(where ${inquiries.status} in ('answered','closed'))`.mapWith(Number),
  }).from(inquiries).where(inquiryScope(workshopId,guest));
  const [c]=await tx.select({all:count(),open:sql<number>`count(*) filter(where ${claimRequests.status}='open')`.mapWith(Number)}).from(claimRequests).where(claims);
  const counts={new:i.new,done:i.done,claims:c.all,openClaims:c.open};
  const total=counts[tab],paging=inboxPage(rawPage,total);
  const rows=tab==='claims'?[]:await tx.query.inquiries.findMany({where:tab==='done'?doneScope:newScope,orderBy:[desc(inquiries.createdAt),desc(inquiries.id)],limit:INBOX_PAGE_SIZE,offset:paging.offset,with:{product:{columns:{name:true}}}});
  const requests=tab==='claims'?await tx.query.claimRequests.findMany({where:claims,orderBy:[desc(eq(claimRequests.status,'open')),desc(claimRequests.createdAt),desc(claimRequests.id)],limit:INBOX_PAGE_SIZE,offset:paging.offset,with:{user:{columns:{name:true,phone:true,email:true}},passport:{columns:{code:true,serial:true,snapshot:true,note:true,createdAt:true}}}}):[];
  return {counts,paging,total,rows,requests};
 });
}
const pendingScope=(id:string,workshopId:string)=>and(eq(inquiries.id,id),eq(inquiries.workshopId,workshopId),eq(inquiries.status,'new'));
async function notPending(tx:Tx|typeof db,id:string,workshopId:string):Promise<never>{
 const [r]=await tx.select({status:inquiries.status}).from(inquiries).where(and(eq(inquiries.id,id),eq(inquiries.workshopId,workshopId))).limit(1);
 if(!r)throw new Oops(L('Không tìm thấy tin này.','We could not find this message.'));
 throw new Oops(L('Tin này đã được xử lý ở nơi khác. Tải lại trang để xem kết quả.','This message has already been handled elsewhere. Refresh the page to see the result.'));
}
/** Only the first pending-status transition can win; registered customer notification
 * commits with the reply. Guest mail dispatch still follows the committed result. */
export async function answerNewInquiry(o:{id:string;workshopId:string;reply:string;shown:boolean;notificationTitle:string}){
 return db.transaction(async tx=>{
  const [q]=await tx.update(inquiries).set({
   reply:o.reply,shown:sql<boolean>`${o.shown} AND ${inquiries.kind}='question'`,status:'answered',answeredAt:new Date(),
  }).where(pendingScope(o.id,o.workshopId)).returning();
  if(!q)return notPending(tx,o.id,o.workshopId);
  if(q.userId)await notify([q.userId],{title:o.notificationTitle,body:o.reply.length>200?`${o.reply.slice(0,200)}…`:o.reply,href:'/tin-nhan'},tx);
  return q;
 });
}
export async function closeNewInquiry(id:string,workshopId:string){
 const [q]=await db.update(inquiries).set({status:'closed',shown:false}).where(pendingScope(id,workshopId)).returning({id:inquiries.id});
 if(!q)return notPending(db,id,workshopId);
 return q;
}
