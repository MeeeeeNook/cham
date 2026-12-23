import 'server-only';
import { audits, db, type Tx } from '@/db';
/** Ghi một dòng nhật ký quản trị. */
export const log = async (actorId: string, action: string, target: string, o: { href?: string; detail?: string } = {}, tx: Tx | typeof db = db) => { await tx.insert(audits).values({ actorId, action, target, href: o.href ?? null, detail: (o.detail ?? '').slice(0, 1000) }); };
