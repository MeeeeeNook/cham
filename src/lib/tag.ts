import 'server-only';
import { eq } from 'drizzle-orm';
import { nfcTags, type Tx } from '@/db';
import { addEvent } from './passport';
import { Oops } from './util';

export const cleanUid = (s: string) => s.toUpperCase().replace(/[^0-9A-F]/g, '');
export async function attachTag(tx: Tx, o: { uid: string; passport: { id: string; snapshotHash: string }; workshopId: string; userId: string }) {
  const [t] = await tx.select().from(nfcTags).where(eq(nfcTags.uid, o.uid)).for('update');
  if (!t || t.workshopId !== o.workshopId) throw new Oops('Chip này chưa được CHẠM cấp cho cơ sở của bạn. Kiểm tra lại số in trên tem.');
  if (t.disabled) throw new Oops('Chip này đã bị khóa.');
  if (t.passportId === o.passport.id) throw new Oops('Chip này đã gắn đúng hộ chiếu này rồi.');
  if (t.passportId) throw new Oops('Chip này đã gắn cho một món đồ khác.');
  const [old] = await tx.select({ id: nfcTags.id }).from(nfcTags).where(eq(nfcTags.passportId, o.passport.id));
  if (old) throw new Oops('Hộ chiếu này đã có tem NFC.');
  await tx.update(nfcTags).set({ passportId: o.passport.id }).where(eq(nfcTags.id, t.id));
  await addEvent(tx, o.passport, 'nfc', t.virtual ? 'Tem thử' : '', o.userId);
}
