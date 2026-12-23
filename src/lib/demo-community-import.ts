import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { and, eq, inArray, or } from 'drizzle-orm';
import { db, posts, settings, users, workshops } from '@/db';
import { COMMUNITY_RELEASE, parseCommunityPosts } from './demo-community';
import { SHOPS } from './demo-data';
import { DEMO_GUIDE_AUTHOR } from './demo-guides';
import { allowDemoAddition } from './demo-seed-policy';
import { hashPassword } from './password';
import { slugify } from './util';

/** No CLI bypass or caller input. Only the six checked-in reviewed records. */
export async function seedDemoCommunity() {
  if (!allowDemoAddition(process.env, 'SEED_DEMO_COMMUNITY')) return { inserted: [], skipped: [], disabled:true };
  const articles = parseCommunityPosts(JSON.parse(await readFile(join(process.cwd(), 'docs', 'demo-community', 'posts.json'), 'utf8')));
  return db.transaction(async tx => {
    const [base] = await tx.select({ key:settings.key }).from(settings).where(eq(settings.key,'demo_4')).for('share');
    const [sample] = await tx.select({ id:workshops.id }).from(workshops)
      .where(and(eq(workshops.demo,true),inArray(workshops.slug,SHOPS.map(s=>slugify(s.name))))).limit(1).for('share');
    if (!base || !sample) throw new Error('Cannot verify canonical demo_4; no community posts were imported.');
    // Marker and all inserts share one transaction, including collisions. Builds cannot resurrect deleted posts.
    const [mark] = await tx.insert(settings).values({ key: COMMUNITY_RELEASE, value:new Date().toISOString() }).onConflictDoNothing().returning();
    if (!mark) return { inserted:[], skipped:articles.map(a=>a.slug), disabled:false };
    const titles = articles.flatMap(a=>[a.titleVi,a.titleEn]);
    const collision = await tx.select({ slug:posts.slug,title:posts.title,titleEn:posts.titleEn }).from(posts)
      .where(or(inArray(posts.slug,articles.map(a=>a.slug)),inArray(posts.title,titles),inArray(posts.titleEn,titles)));
    const todo = articles.filter(a=>!collision.some(p=>p.slug===a.slug || [p.title,p.titleEn].some(t=>t===a.titleVi||t===a.titleEn)));
    if (!todo.length) return { inserted:[], skipped:articles.map(a=>a.slug), disabled:false };
    let [author] = await tx.select().from(users).where(eq(users.email,DEMO_GUIDE_AUTHOR.email)).for('share');
    if (author && (!author.locked || !author.demo || !author.guest || author.role !== 'user' || author.name !== DEMO_GUIDE_AUTHOR.name)) throw new Error('Editorial demo email is not the locked editorial author. No inserts.');
    if (!author) {
      [author] = await tx.insert(users).values({...DEMO_GUIDE_AUTHOR,passwordHash:await hashPassword(randomBytes(32).toString('hex')),locked:true,demo:true,guest:true}).onConflictDoNothing().returning();
      if (!author) throw new Error('Editorial author created concurrently. Retry to verify identity.');
    }
    const inserted = await tx.insert(posts).values(todo.map(a=>({
      slug:a.slug, kind:a.kind, authorId:author.id, title:a.titleVi, titleEn:a.titleEn, excerpt:a.excerptVi, excerptEn:a.excerptEn,
      body:a.bodyVi, bodyEn:a.bodyEn, status:'published' as const, demo:true, featured:false, publishedAt:new Date(),
      // Intentionally no documentary photo: PostCard falls back to existing neutral drawn art.
    }))).onConflictDoNothing({target:posts.slug}).returning({slug:posts.slug});
    return { inserted:inserted.map(r=>r.slug), skipped:articles.filter(a=>!inserted.some(r=>r.slug===a.slug)).map(a=>a.slug), disabled:false };
  });
}
