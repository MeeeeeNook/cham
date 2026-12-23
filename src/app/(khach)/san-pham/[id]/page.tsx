import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count, eq } from 'drizzle-orm';
import { toggleFavorite } from '@/actions/buyer';
import { ActButton, Share } from '@/components/client';
import { Icon } from '@/components/icon';
import { Kin } from '@/components/kin';
import { Gallery } from '@/components/gallery';
import { Bar, Photo } from '@/components/ui';
import { db, favorites, passports, products } from '@/db';
import { getUser } from '@/lib/auth';

import { isId } from '@/lib/util';
import { getF } from '@/lib/lang';
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = isId(id) ? await db.query.products.findFirst({ where: and(eq(products.id, id), eq(products.status, 'active')), columns: { name: true, summary: true }, with: { images: { limit: 1 } } }) : null;
  return p ? { title: p.name, description: p.summary, openGraph: { title: p.name, description: p.summary, images: p.images.map((i) => `/anh/${i.imageId}`) } } : {};
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { c, craftName, num, t } = await getF();
  const { id } = await params;
  const p = isId(id) ? await db.query.products.findFirst({ where: and(eq(products.id, id), eq(products.status, 'active')), with: { images: { orderBy: (i, { asc }) => asc(i.position) }, workshop: { with: { village: true } }, artisan: true } }) : null;
  if (!p || p.workshop.status !== 'approved') notFound();
  const u = await getUser(), w = p.workshop, a = p.artisan;
  const [[n], fav] = await Promise.all([db.select({ all: count(), own: count(passports.ownerId) }).from(passports).where(eq(passports.productId, id)), u ? db.select().from(favorites).where(and(eq(favorites.userId, u.id), eq(favorites.productId, id))) : []]);
  const name = c(p.name, p.nameEn);
  const facts = ([[t('Chất liệu', 'Materials'), c(p.materials, p.materialsEn)], [t('Cách làm', 'Technique'), c(p.technique, p.techniqueEn)], [t('Hoa văn', 'Pattern'), c(p.pattern, p.patternEn)], [t('Nguyên liệu lấy từ', 'Materials from'), c(p.source, p.sourceEn)], [t('Kích thước', 'Dimensions'), c(p.dimensions, p.dimensionsEn)], [t('Khối lượng', 'Weight'), p.weight], [t('Thời gian làm', 'Making time'), p.makingDays ? t(`${p.makingDays} ngày`, `${p.makingDays} days`) : ''], ['OCOP', p.ocop ? t(`${p.ocop} sao`, `${p.ocop} stars`) : '']] as [string, string][]).filter(([, v]) => v);
  return <main className="page wide item"><Bar title="" back="/kham-pha"><span className="grow" />
    {u && <ActButton action={toggleFavorite} hidden={{ id }} className="ic" label={fav.length ? t('Bỏ lưu', 'Remove from saved') : t('Lưu lại', 'Save')}><span style={{ color: fav.length ? 'var(--son)' : undefined, display: 'grid' }}><Icon n="heart" /></span></ActButton>}<Share title={name} /></Bar>
    <div className="it-top">{p.images.length ? <Gallery ids={p.images.map((i) => i.imageId)} alt={name} /> : <div className="gx"><span className="big"><Photo craft={p.craft} /></span></div>}
      <div className="it-tx"><p className="muted">{craftName(p.craft)}{w.village ? `, ${w.village.name}` : ''}</p><h1>{name}</h1>{p.summary && <p className="ld">{c(p.summary, p.summaryEn)}</p>}
        <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <Link className="shop" href={`/co-so/${w.slug}`}><Icon n="store" /><span className="grow"><b>{w.name}{w.demo ? t(' (mẫu)', ' (sample)') : ''}</b><span className="small muted">{w.address}, {w.province}</span></span><Icon n="next" s={20} /></Link>
        {n.all > 0 && <p className="small muted">{t(`${num(n.all)} chiếc đã có hộ chiếu, ${num(n.own)} chiếc đã có chủ.`, `${num(n.all)} pieces have passports, ${num(n.own)} are owned.`)}</p>}</div></div>
    {p.story && <section className="it-st"><h2>{t('Câu chuyện', 'The story')}</h2><div className="pre">{c(p.story, p.storyEn)}</div>{a && <aside><b>{a.name}</b>{a.title && <span>{c(a.title, a.titleEn)}{a.birthYear ? t(`, sinh năm ${a.birthYear}`, `, born ${a.birthYear}`) : ''}</span>}{a.bio && <p>{c(a.bio, a.bioEn)}</p>}</aside>}</section>}
    {p.steps.length > 0 && <section className="it-pr"><div className="hd"><h2>{t('Quy trình làm', 'How it is made')}</h2><p className="muted">{w.demo ? t(`${p.steps.length} công đoạn. Sản phẩm mẫu, hình dựng bằng máy tính.`, `${p.steps.length} steps. Sample product with computer-made pictures.`) : t(`${p.steps.length} công đoạn, do ${w.name} kể và chụp.`, `${p.steps.length} steps, told and photographed by ${w.name}.`)}</p></div><ol>{p.steps.map((s, i) => <li key={i} className={s.image ? 'has' : undefined}>{s.image && <img src={`/anh/${s.image}`} alt="" loading="lazy" />}<div><span className="no">{i + 1}</span><h3>{c(s.title, p.stepsEn[i]?.title)}</h3>{s.detail && <p>{c(s.detail, p.stepsEn[i]?.detail)}</p>}</div></li>)}</ol></section>}
    {p.care && <section className="stack it-care"><h2>{t('Giữ gìn và sửa chữa', 'Care and repair')}</h2><p className="pre">{c(p.care, p.careEn)}</p></section>}
    <Kin id={p.id} />
  </main>;
}
