import 'server-only';
import { and, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { articleReadWindows, db, posts } from '@/db';
import { published } from '@/lib/shop';
import { sha } from '@/lib/util';
import { ARTICLE_READ_VERSION, ARTICLE_WINDOW_MS, eligibleArticleViewer, type ViewerFlags } from './article-engagement';

// Explicit SQL aliases inside correlated subqueries: Drizzle relational query
// rewrites Column objects to the outer alias, so inner fields must stay qualified.
// Correlated outer references must also be explicit: direct SELECT projections
// strip Column table qualifiers and may accidentally bind id to the inner user.
const outerPostId = sql.raw('"posts"."id"'), outerAuthorId = sql.raw('"posts"."author_id"'), outerWorkshopId = sql.raw('"posts"."workshop_id"');
const realArticle = and(eq(posts.demo,false), or(isNull(posts.workshopId), sql`exists (select 1 from cham.workshops w where w.id=${outerWorkshopId} and w.demo=false)`))!;
const eligibleActor = sql`u.demo=false and u.guest=false and u.locked=false and u.role='user'`;
export const eligiblePublicLikes = sql<number>`(select count(*)::int from cham.reactions r inner join cham.users u on u.id=r.user_id where r.post_id=${outerPostId} and r.kind='like' and ${eligibleActor} and r.user_id is distinct from ${outerAuthorId})`;
export const eligiblePublicComments = sql<number>`(select count(*)::int from cham.comments c inner join cham.users u on u.id=c.user_id where c.post_id=${outerPostId} and c.hidden=false and ${eligibleActor} and c.user_id is distinct from ${outerAuthorId})`;
export const articlePopularity = sql<number>`case when ${realArticle} then ${posts.qualifiedEngagedViews} + 3 * ${eligiblePublicLikes} + 4 * ${eligiblePublicComments} else 0 end`;

/** Single transaction and post row lock: one count per ephemeral article token window.
 * The historical views field is deliberately never modified. */
export async function registerArticleOpening(postId: string, token: string, viewer: ViewerFlags | null) {
  if (!eligibleArticleViewer(viewer,null)) return false;
  // Purge expired unlinkable windows when traffic resumes, including quiet articles.
  await db.delete(articleReadWindows).where(lte(articleReadWindows.expiresAt,new Date()));
  return db.transaction(async tx => {
    const [p] = await tx.select({ authorId: posts.authorId }).from(posts)
      .where(and(eq(posts.id,postId),published,realArticle)).for('update');
    if (!p || !eligibleArticleViewer(viewer,p.authorId)) return false;
    const now = new Date(), expiresAt = new Date(now.getTime()+ARTICLE_WINDOW_MS);
    // Only delete transient expired tokens, never historic aggregates or user data.
    const [added] = await tx.insert(articleReadWindows).values({
      postId, digest: sha(`${ARTICLE_READ_VERSION}:${postId}:${token}`), expiresAt,
    }).onConflictDoNothing().returning({ postId: articleReadWindows.postId });
    if (!added) return false;
    await tx.update(posts).set({ qualifiedEngagedViews: sql`${posts.qualifiedEngagedViews}+1` }).where(eq(posts.id,postId));
    return true;
  });
}
