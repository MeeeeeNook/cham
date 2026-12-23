import 'server-only';
import { and, eq, gt } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { db, members, sessions, users, workshops } from '@/db';
import { L } from '@/lib/fmt';
import { isRealAdmin } from './admin-role';
import { Oops, sha, token } from './util';

const COOKIE = 'cham_s';
const DAYS = 30;

function deviceName(ua: string) {
  const os = /iPhone|iPad/.test(ua) ? 'iPhone, iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Thiết bị khác';
  const b = /Zalo/.test(ua) ? 'Zalo' : /FBAN|FBAV/.test(ua) ? 'Facebook' : /Edg/.test(ua) ? 'Edge' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : 'trình duyệt';
  return `${b} trên ${os}`;
}
export async function startSession(userId: string) {
  const t = token();
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.insert(sessions).values({ id: sha(t), userId, expiresAt, device: deviceName((await headers()).get('user-agent') ?? '') });
  (await cookies()).set(COOKIE, t, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && !process.env.INSECURE_COOKIE, path: '/', expires: expiresAt });
}
export async function endSession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await db.delete(sessions).where(eq(sessions.id, sha(t)));
  jar.delete(COOKIE);
}
export const getSession = cache(async () => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [r] = await db.select({ sid: sessions.id, user: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha(t)), gt(sessions.expiresAt, new Date())));
  if (!r || r.user.locked) return null;
  const { passwordHash: _, ...user } = r.user;
  return { sid: r.sid, user };
});
export type User = NonNullable<Awaited<ReturnType<typeof getSession>>>['user'];
export const getUser = async () => (await getSession())?.user ?? null;

/** Dùng trong trang: chưa đăng nhập thì đưa sang màn đăng nhập rồi quay lại. */
export async function pageUser(back: string) {
  const u = await getUser();
  if (!u) redirect(`/dang-nhap?tiep=${encodeURIComponent(back)}`);
  return u;
}
/** Dùng trong hành động. */
export async function actUser() {
  const u = await getUser();
  if (!u) throw new Oops(L('Phiên đăng nhập đã hết. Đăng nhập lại rồi thử tiếp.', 'Your session has ended. Sign in again to continue.'));
  return u;
}
export async function pageAdmin() {
  const u = await pageUser('/quan-tri');
  if (!isRealAdmin(u)) notFound();
  return u;
}
export async function actAdmin() {
  const u = await actUser();
  if (!isRealAdmin(u)) throw new Oops('Chỉ quản trị viên thật đang hoạt động làm được việc này.');
  return u;
}

const access = cache(async (slug: string, userId: string) => {
  const [r] = await db.select({ workshop: workshops, role: members.role }).from(workshops)
    .innerJoin(members, and(eq(members.workshopId, workshops.id), eq(members.userId, userId))).where(eq(workshops.slug, slug));
  return r ?? null;
});
export async function pageWorkshop(slug: string) {
  const user = await pageUser(`/xuong/${slug}`);
  const a = await access(slug, user.id);
  if (!a || (user.guest && !a.workshop.demo)) notFound();
  return { user, workshop: a.workshop, isOwner: a.role === 'owner' };
}
export async function actWorkshop(fd: FormData | string, need: { owner?: boolean; approved?: boolean } = {}) {
  const user = await actUser();
  const a = await access(typeof fd === 'string' ? fd : String(fd.get('w') ?? ''), user.id);
  if (!a || (user.guest && !a.workshop.demo)) throw new Oops('Bạn không có quyền ở xưởng này.');
  if (need.owner && a.role !== 'owner') throw new Oops('Chỉ chủ xưởng làm được việc này.');
  if (a.workshop.status === 'suspended') throw new Oops('Xưởng đang bị tạm khóa. Liên hệ CHẠM để được hỗ trợ.');
  if (need.approved && a.workshop.status !== 'approved') throw new Oops('Xưởng cần được CHẠM duyệt trước.');
  return { user, workshop: a.workshop, isOwner: a.role === 'owner' };
}
export { safeNext } from './return-path';
export async function clientIp() {
  const h = await headers();
  return (h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0] || 'local').trim();
}
export async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000';
  return `${h.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
}
