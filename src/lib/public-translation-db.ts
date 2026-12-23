import 'server-only';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { comments, db, inquiries, posts, products, workshops } from '@/db';
import { live } from '@/lib/query';
import { published } from '@/lib/shop';
import type { TranslationTarget, TranslationText } from '@/lib/public-translation';
export async function readPublicTranslation(t: TranslationTarget): Promise<TranslationText | null> {
  if (t.kind === 'comment') {
    const [r] = await db.select({ body: comments.body }).from(comments)
      .innerJoin(posts, eq(posts.id, comments.postId))
      .where(and(eq(comments.id, t.id), eq(comments.postId, t.parentId), eq(comments.hidden, false), published));
    return r ?? null;
  }
  const activeProducts = db.select({ id: products.id }).from(products)
    .where(and(eq(products.status, 'active'), eq(products.workshopId, t.parentId), inArray(products.workshopId, live())));
  const [r] = await db.select({ question: inquiries.message, answer: inquiries.reply }).from(inquiries)
    .innerJoin(workshops, eq(workshops.id, inquiries.workshopId))
    .where(and(eq(inquiries.id, t.id), eq(inquiries.workshopId, t.parentId), eq(workshops.status, 'approved'),
      eq(inquiries.shown, true), eq(inquiries.kind, 'question'), eq(inquiries.status, 'answered'),
      or(isNull(inquiries.productId), inArray(inquiries.productId, activeProducts)),
      t.productId ? eq(inquiries.productId, t.productId) : undefined));
  return r ?? null;
}
