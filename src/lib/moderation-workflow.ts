import 'server-only';
import { eq } from 'drizzle-orm';
import { db, posts, productImages, products, workshops } from '@/db';
import { L } from './fmt';
import { Oops } from './util';
import { postSeen, productSeen, workshopSeen, WORKSHOP_REVIEWED } from './review-snapshot';
const stale = ()=>new Oops(L('Hồ sơ vừa thay đổi hoặc đã được xử lý. Tải lại trang để xem bản mới trước khi duyệt.', 'This record has changed or has already been reviewed. Refresh the page to review the latest version.'));
const invalid=()=>new Oops(L('Thao tác không hợp lệ.', 'Invalid action.'));

export async function moderateWorkshop(id:string, go:string, seen:string, note:string){
  if(!['sua-ok','sua-khong','approved','rejected','suspended'].includes(go))throw invalid();
  return db.transaction(async tx=>{
    const [w]=await tx.select().from(workshops).where(eq(workshops.id,id)).for('update');
    if(!w||seen!==workshopSeen(w))throw stale();
    if(go==='sua-ok'||go==='sua-khong'){
      if(w.status!=='approved'||!w.pending||Object.keys(w.pending).some(k=>!WORKSHOP_REVIEWED.includes(k as typeof WORKSHOP_REVIEWED[number])))throw stale();
      const [updated]=await tx.update(workshops).set({...(go==='sua-ok'?w.pending as Partial<typeof workshops.$inferInsert>:{}),pending:null}).where(eq(workshops.id,id)).returning();
      return {old:w,updated};
    }
    if(go==='approved'?!['pending','rejected','suspended'].includes(w.status):go==='rejected'?w.status!=='pending':w.status!=='approved')throw stale();
    const [updated]=await tx.update(workshops).set({status:go as 'approved'|'rejected'|'suspended',reviewNote:note||null}).where(eq(workshops.id,id)).returning();
    return {old:w,updated};
  });
}

export async function moderateProduct(id:string,go:string,seen:string,note:string){
  if(!['publish','back','down'].includes(go))throw invalid();
  return db.transaction(async tx=>{
    // Lock workshop before product, consistent with claim scope lock ordering.
    const [hint]=await tx.select({workshopId:products.workshopId}).from(products).where(eq(products.id,id));
    if(!hint)throw stale();
    const [w]=await tx.select().from(workshops).where(eq(workshops.id,hint.workshopId)).for('share');
    const [p]=await tx.select().from(products).where(eq(products.id,id)).for('update');
    if(!w||!p||w.id!==p.workshopId)throw stale();
    // saveProduct updates the parent row before changing gallery rows in the
    // same transaction, so this lock also serialises normal gallery edits.
    const images=await tx.select().from(productImages).where(eq(productImages.productId,id)).for('share');
    if(seen!==productSeen(p,images))throw stale();
    if(go==='down'?!['active','archived'].includes(p.status):p.status!=='pending')throw stale();
    if(go==='publish'&&w.status!=='approved')throw new Oops(L('Xưởng này chưa được duyệt. Duyệt xưởng trước.', 'This workshop is not approved. Approve it first.'));
    await tx.update(products).set({...(go==='publish'?{status:'active' as const,reviewNote:null,publishedAt:p.publishedAt??new Date()}:{status:'rejected' as const,reviewNote:note}),updatedAt:new Date(Math.max(Date.now(),p.updatedAt.getTime()+1))}).where(eq(products.id,id));
    return {...p,workshop:w};
  });
}

export async function moderatePost(id:string,go:string,seen:string,note:string){
  if(!['publish','back','hide','show','feature'].includes(go))throw invalid();
  return db.transaction(async tx=>{
    const [p]=await tx.select().from(posts).where(eq(posts.id,id)).for('update');
    if(!p||seen!==postSeen(p))throw stale();
    if(go==='feature'||go==='hide'?p.status!=='published':go==='show'?p.status!=='hidden':p.status!=='pending')throw stale();
    await tx.update(posts).set({...(go==='feature'?{featured:!p.featured}:go==='hide'?{status:'hidden' as const}:go==='show'?{status:'published' as const}:go==='back'?{status:'rejected' as const,reviewNote:note}:{status:'published' as const,reviewNote:null,publishedAt:p.publishedAt??new Date()}),updatedAt:new Date(Math.max(Date.now(),p.updatedAt.getTime()+1))}).where(eq(posts.id,id));
    return p;
  });
}
