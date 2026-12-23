import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/passport';
export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = await siteUrl();
  return { rules: { userAgent: '*', allow: '/', disallow: ['/quan-tri', '/khoi-tao', '/api/', '/xuong/', '/in/', '/p/', '/t?', '/tai-khoan', '/tu-do', '/thong-bao', '/yeu-thich', '/viet', '/nhan-qua', '/dat-lai-mat-khau'] }, sitemap: `${base}/sitemap.xml` };
}
