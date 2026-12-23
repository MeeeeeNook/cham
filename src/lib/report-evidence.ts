import 'server-only';
import { and, eq, isNotNull } from 'drizzle-orm';
import { claimRequests, db, images, recognitions, reports } from '@/db';
import { L } from './fmt';
import { Oops } from './util';

export const invalidReportPhoto = () => new Oops(L('Ảnh báo cáo không hợp lệ. Chọn và tải ảnh mới của bạn.', 'This report photo is not available. Select and upload a new photo of your own.'));

/** The authenticated reporter's ID comes from the server action, not the form.
 * Evidence is private when uploaded; never repurpose a public or claim photo.
 * Serialize reuse by locking the image, then check associations in a fresh
 * statement (a waiting SELECT's earlier snapshot need not see a concurrent insert).
 */
export async function insertBuyerReport(input: typeof reports.$inferInsert) {
  return db.transaction(async tx => {
    if (input.imageId) {
      if (!input.reporterId) throw invalidReportPhoto();
      const [photo] = await tx.select({id: images.id}).from(images).where(and(
        eq(images.id,input.imageId), eq(images.ownerId,input.reporterId),
        eq(images.secret,true), eq(images.reportEvidence,true), eq(images.claimEvidence,false), isNotNull(images.bytes),
      )).for('update');
      if (!photo) throw invalidReportPhoto();
      const [prior] = await tx.select({id: reports.id}).from(reports).where(eq(reports.imageId,photo.id)).limit(1);
      const [claim] = await tx.select({id: claimRequests.id}).from(claimRequests).where(eq(claimRequests.imageId,photo.id)).limit(1);
      const [recognition] = await tx.select({id: recognitions.id}).from(recognitions).where(eq(recognitions.imageId,photo.id)).limit(1);
      if (prior || claim || recognition) throw invalidReportPhoto();
    }
    const [row] = await tx.insert(reports).values(input).returning({id:reports.id});
    return row.id;
  });
}
