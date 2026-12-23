import { and, eq, gt } from 'drizzle-orm';
import { db, subscriptions } from '@/db';
import type { Craft } from '@/lib/format';
import { CRAFT_EN } from '@/lib/fmt';
import { intact, siteUrl } from '@/lib/passport';
import { findPassport } from '@/lib/passport-view';

/** Hồ sơ dạng máy đọc được cho nhà nhập khẩu, có trong gói Export. */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const p = await findPassport((await params).code);
  if (!p) return Response.json({ error: 'not_found' }, { status: 404 });
  const [sub] = await db.select().from(subscriptions).where(and(eq(subscriptions.workshopId, p.workshopId), eq(subscriptions.plan, 'export'), eq(subscriptions.status, 'active'), gt(subscriptions.endsAt, new Date())));
  if (!sub) return Response.json({ error: 'not_enabled', message: 'Xưởng chưa dùng gói Export.' }, { status: 403 });
  const s = p.snapshot, base = await siteUrl();
  return Response.json({
    '@context': 'https://schema.org', '@type': 'IndividualProduct', '@id': `${base}/p/${p.code}`, identifier: p.code, serialNumber: String(p.serial),
    name: s.product.nameEn || s.product.name, alternateName: s.product.name, description: s.product.summaryEn || s.product.summary, category: CRAFT_EN[s.product.craft as Craft], material: s.product.materialsEn || s.product.materials,
    size: s.product.dimensionsEn || s.product.dimensions || undefined, weight: s.product.weight || undefined, productionDate: s.madeOn, countryOfOrigin: 'VN', image: s.product.images.map((i) => `${base}/anh/${i}`),
    manufacturer: { '@type': 'Organization', name: s.workshop.name, address: { '@type': 'PostalAddress', streetAddress: s.workshop.address, addressRegion: s.workshop.province, addressCountry: 'VN' } },
    additionalProperty: [{ '@type': 'PropertyValue', name: 'technique', value: s.product.techniqueEn || s.product.technique }, { '@type': 'PropertyValue', name: 'status', value: p.status }, { '@type': 'PropertyValue', name: 'recordHash', value: p.snapshotHash }, { '@type': 'PropertyValue', name: 'recordIntact', value: intact(p, p.events) }],
  }, { headers: { 'Access-Control-Allow-Origin': '*' } });
}
