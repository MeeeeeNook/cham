import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Step } from '@/db';
import { getF } from '@/lib/lang';
import { makerHref } from '@/lib/shop';
import { SpyTabs } from './site-nav';

export type Full = { summary: string; summaryEn?: string; story: string; storyEn?: string; origin?: string; originEn?: string; pattern?: string; patternEn?: string; materials: string; materialsEn?: string; technique: string; techniqueEn?: string; source?: string; sourceEn?: string; usage?: string; usageEn?: string; care: string; careEn?: string; dimensions: string; dimensionsEn?: string; weight: string; makingDays: number | null; ocop?: number | null; steps: Step[]; stepsEn?: Step[] };
export type Maker = { name: string; title: string; titleEn?: string; birthYear?: number | null; bio?: string; bioEn?: string; imageId?: string | null; id?: string } | null;
/** "1,3 kg cả đôi" sang "1.3 kg for the pair". Chữ lạ thì giữ nguyên. */
export const weight = (s: string, en: boolean) => !en ? s : s.replace(/(\d),(\d)/g, '$1.$2').replace(/cả đôi/i, 'for the pair').replace(/cả bộ/i, 'for the set').replace(/mỗi chiếc|một chiếc/i, 'each').replace(/khoảng/i, 'about').replace(/(\d)\s*(?:gam|gram)\b/i, '$1 g').replace(/(\d)\s*(?:cân|ký|kí|kilogam)(?![\p{L}])/iu, '$1 kg');
export async function specRows(p: Full): Promise<[string, string][]> {
  const { t, c, en } = await getF();
  return ([[t('Chất liệu', 'Materials'), c(p.materials, p.materialsEn)], [t('Kỹ thuật', 'Technique'), c(p.technique, p.techniqueEn)], [t('Kích thước', 'Dimensions'), c(p.dimensions, p.dimensionsEn)], [t('Khối lượng', 'Weight'), weight(p.weight, en)], [t('Thời gian làm', 'Making time'), p.makingDays ? t(`${p.makingDays} ngày`, `${p.makingDays} days`) : ''], ['OCOP', p.ocop ? t(`${p.ocop} sao`, `${p.ocop} stars, Vietnam’s rating for local products`) : '']] as [string, string][]).filter(([, v]) => v);
}
/** Toàn bộ nội dung của một món đồ. Trang sản phẩm và hộ chiếu dùng chung. */
export async function ProductBody({ p, maker, shop, extra = [], more }: { p: Full; maker: Maker; shop?: ReactNode; extra?: [string, string, ReactNode][]; more?: ReactNode }) {
  const { t, c } = await getF();
  const S: [string, string, ReactNode][] = [];
  if (p.story || maker) S.push(['cau-chuyen', t('Câu chuyện', 'Story'), <><h2>{t('Câu chuyện', 'The story')}</h2>{p.story && <div className="read">{c(p.story, p.storyEn)}</div>}{maker && <div className="mkr"><span className="fa">{maker.imageId ? <img src={`/anh/${maker.imageId}`} alt="" /> : maker.name.trim().split(' ').at(-1)![0]}</span><b>{maker.id ? <Link href={makerHref({ id: maker.id, name: maker.name })}>{maker.name}</Link> : maker.name}</b>{maker.title && <span className="m">{c(maker.title, maker.titleEn)}{maker.birthYear ? t(`, sinh năm ${maker.birthYear}`, `, born ${maker.birthYear}`) : ''}</span>}{maker.bio && <p>{c(maker.bio, maker.bioEn)}</p>}</div>}</>]);
  if (p.origin || p.pattern || p.source) S.push(['nguon-goc', t('Nguồn gốc, ý nghĩa', 'Origin and meaning'), <><h2>{t('Nguồn gốc và ý nghĩa', 'Origin and meaning')}</h2>{p.origin && <div className="read">{c(p.origin, p.originEn)}</div>}{p.pattern && <><h3>{t('Hoa văn nói điều gì', 'What the pattern means')}</h3><div className="read">{c(p.pattern, p.patternEn)}</div></>}{p.source && <><h3>{t('Nguyên liệu lấy từ đâu', 'Where the materials come from')}</h3><div className="read">{c(p.source, p.sourceEn)}</div></>}</>]);
  if (p.steps.length) S.push(['cach-lam', t('Cách làm', 'How it is made'), <><h2>{t(`Cách làm, ${p.steps.length} công đoạn`, `How it is made, in ${p.steps.length} steps`)}</h2><ol className={`stp ${p.steps.length === 3 ? 'three1' : ''}`}>{p.steps.map((s, i) => <li key={i}>{s.image && <span className="im"><img src={`/anh/${s.image}`} alt="" loading="lazy" /></span>}<div><h3>{c(s.title, p.stepsEn?.[i]?.title)}</h3>{s.detail && <p>{c(s.detail, p.stepsEn?.[i]?.detail)}</p>}</div></li>)}</ol></>]);
  const specs = await specRows(p);
  if (specs.length || p.usage || p.care) S.push(['thong-so', t('Thông số, bảo quản', 'Details and care'), <><h2>{t('Thông số', 'Details')}</h2><dl className="sp" style={{ maxWidth: '46em' }}>{specs.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{p.usage && <><h3>{t('Dùng thế nào', 'How to use it')}</h3><div className="read">{c(p.usage, p.usageEn)}</div></>}{p.care && <><h3>{t('Giữ gìn và sửa chữa', 'Care and repair')}</h3><div className="read">{c(p.care, p.careEn)}</div></>}</>]);
  S.push(...extra);
  return <><SpyTabs label={t('Các phần', 'Sections')} items={S.map(([k, l]) => [k, l])} /><div className="pdw"><div className="pdx">{S.map(([k, , n]) => <section key={k} id={k}>{n}</section>)}</div>{shop && <aside className="pda">{shop}</aside>}</div>{more && <div className="pdm">{more}</div>}</>;
}
export async function ShopStrip({ w, note }: { w: { slug: string; name: string; address: string; province: string; coverId: string | null; tagline: string; taglineEn: string; craft: string; hours?: string; hoursEn?: string }; note?: string }) {
  const { t, c } = await getF();
  const say = w.hours ? c(w.hours, w.hoursEn) : '';
  return <div className="shopc"><Link className="im" href={`/nha-ban/${w.slug}`} tabIndex={-1} aria-hidden="true">{w.coverId && <img src={`/anh/${w.coverId}`} alt="" loading="lazy" />}</Link><div><h3 style={{ fontSize: 18 }}>{w.name}</h3>{w.tagline && <p>{c(w.tagline, w.taglineEn)}</p>}<p className="small muted">{w.address}, {w.province}{note ? `. ${note}` : ''}</p>{say && <p className="small muted">{t('Mở cửa: ', 'Open: ')}{say}</p>}</div><Link className="btn alt" href={`/nha-ban/${w.slug}`}>{t('Vào trang nhà bán', 'See the workshop page')}</Link></div>;
}
