import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { db, members, users, workshops, type Tx } from '@/db';
import { Oops } from './util';
/** Match active real administrators; a locked real admin still counts as an
 * existing identity for first-admin bootstrap, which must not reopen. */
export const realAdminWhere = (includeLocked=false) => and(eq(users.role,'admin'),eq(users.demo,false),eq(users.guest,false),includeLocked?undefined:eq(users.locked,false));
export async function setAdminRole(id:string, role:'admin'|'user', tx:Tx|typeof db=db) {
  // Atomic condition also prevents a target becoming ineligible after the form
  // or setup code was validated. Demotion of a malformed role remains possible.
  const [u]=await tx.update(users).set({role}).where(and(eq(users.id,id),role==='admin'?and(eq(users.demo,false),eq(users.guest,false),eq(users.locked,false)):undefined)).returning({id:users.id});
  if(!u)throw new Oops(role==='admin'?'Chỉ tài khoản thật, đang hoạt động mới được nhận quyền quản trị.':'Không tìm thấy tài khoản này.');
  return u.id;
}
/** Prefer the canonical shared preview. Never select a locked editorial guest,
 * a malformed privileged role, or membership of a real workshop. */
export async function eligiblePreview() {
  const [r]=await db.select({id:users.id,slug:workshops.slug}).from(users)
    .innerJoin(members,eq(members.userId,users.id))
    .innerJoin(workshops,eq(workshops.id,members.workshopId))
    .where(and(eq(users.guest,true),eq(users.demo,true),eq(users.locked,false),eq(users.role,'user'),eq(workshops.demo,true),eq(workshops.status,'approved')))
     .orderBy(sql`case when ${users.email}='xemthu@cham.test' then 0 else 1 end`,workshops.createdAt,users.id).limit(1);
  return r??null;
}
