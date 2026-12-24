import type { MetadataRoute } from 'next';
import { and, eq } from 'drizzle-orm';
import { artisans, db, dbUrl, posts, products, villages, workshops } from '@/db';
import { siteUrl } from '@/lib/passport';
import { makerHref } from '@/lib/shop';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const b = await siteUrl(), fixed = ['', '/san-pham', '/nha-ban', '/nghe-nhan', '/lang-nghe', '/kham-pha', '/quet', '/tem-mau', '/nhan-dien', '/huong-dan', '/hoi-dap', '/ve-cham', '/lien-he', '/xuong', '/dieu-khoan', '/nguon-anh'].map((p) => ({ url: b + p }));
  if (!dbUrl()) return fixed;
  const [ps, ws, vs, as, ms] = await Promise.all([
    db.select({ slug: products.slug, id: products.id, at: products.updatedAt }).from(products).innerJoin(workshops, eq(workshops.id, products.workshopId)).where(and(eq(products.status, 'active'), eq(workshops.status, 'approved'))).limit(5000),
    db.select({ slug: workshops.slug }).from(workshops).where(eq(workshops.status, 'approved')).limit(5000),
    db.select({ slug: villages.slug }).from(villages), db.select({ slug: posts.slug, at: posts.updatedAt }).from(posts).where(eq(posts.status, 'published')).limit(5000),
    db.select({ id: artisans.id, name: artisans.name }).from(artisans).innerJoin(workshops, eq(workshops.id, artisans.workshopId)).where(eq(workshops.status, 'approved')).limit(5000)]);
  return [...fixed, ...ps.map((x) => ({ url: `${b}/san-pham/${x.slug ?? x.id}`, lastModified: x.at })), ...ws.map((x) => ({ url: `${b}/nha-ban/${x.slug}` })), ...vs.map((x) => ({ url: `${b}/lang-nghe/${x.slug}` })), ...as.map((x) => ({ url: `${b}/bai/${x.slug}`, lastModified: x.at })), ...ms.map((x) => ({ url: b + makerHref(x) }))];
}
