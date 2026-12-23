import Link from 'next/link';
import type { ReactNode } from 'react';
import QRCode from 'qrcode';
import { artSvg, hasArt } from '@/lib/art';
import { getF } from '@/lib/lang';
import { kindName, minutes } from '@/lib/posts';
import { publicAuthorName, type PublicAuthor } from '@/lib/admin-role';

import { Back } from './client';
export { Pager } from './pager';
import { Icon } from './icon';

export function Bar({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return <header className="bar">{back && <Back href={back} />}<h1>{title}</h1>{children}</header>;
}
export function Photo({ id, craft, alt = '', eager, thumbnail }: { id?: string | null; craft: string; alt?: string; eager?: boolean; thumbnail?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (id && thumbnail) return <picture style={{display:'contents'}}><source media="(max-resolution: 2dppx), (max-width: 420px) and (max-resolution: 3dppx)" srcSet={`/anh/thu-nho/${thumbnail}`} /><img src={`/anh/${id}`} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" /></picture>;
  if (id) return <img src={`/anh/${id}`} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />;
  if (hasArt(craft)) return <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: artSvg(craft) }} />;
  return <span style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', color: 'var(--cham-l)', background: 'var(--wash)' }}><Icon n="box" s={30} /></span>;
}
export const Thumb = (p: { id?: string | null; craft: string }) => <span className="thumb"><Photo {...p} /></span>;
export const productHref = (p: { id: string; slug?: string | null }) => `/san-pham/${p.slug ?? p.id}`;
export const hasDemoLabel = (text: string) => /\((?:minh họa|demo)(?:\s*\/\s*(?:minh họa|demo))*\)\s*$/iu.test(text);
const DemoBadge = ({ label }: { label: string }) => <span className="demo-badge">{label}</span>;
export type CardProduct = { materials?: string; materialsEn?: string; id: string; slug?: string | null; name: string; nameEn: string; craft: string; images: { imageId: string }[]; workshop: { name: string; province?: string; demo: boolean } };
export async function ProductCard({ p, eager, own, tagLabel, thumbnail }: { p: CardProduct; eager?: boolean; own?: boolean; tagLabel?: string; thumbnail?: string }) {
  const { c, t } = await getF(), name = c(p.name, p.nameEn), sub = (own && c(p.materials ?? '', p.materialsEn ?? '')) || p.workshop.name;
  return <Link className="pc" href={productHref(p)}><span className="im"><Photo id={p.images[0]?.imageId} craft={p.craft} alt="" eager={eager} thumbnail={thumbnail} /></span><h3>{name}</h3><span className="m">{sub}{p.workshop.demo && !hasDemoLabel(name) && !hasDemoLabel(sub) && <DemoBadge label={t('Minh họa','Demo')} />}</span>{tagLabel && <span className="m" data-nfc-record>{tagLabel}</span>}</Link>;
}
export type CardShop = { slug: string; name: string; craft: string; province: string; coverId: string | null; tagline: string; taglineEn: string; demo: boolean; village?: { name: string } | null; products?: unknown[] };
export async function ShopCard({ w, n }: { w: CardShop; n?: number }) {
  const { c, craftName, t } = await getF();
  return <Link className="sc" href={`/nha-ban/${w.slug}`}><span className="im"><Photo id={w.coverId} craft={w.craft} alt="" /></span><span className="tx"><h3>{w.name}</h3><span className="m">{craftName(w.craft)}, {w.village ? `${w.village.name}, ` : ''}{w.province}{w.demo && !hasDemoLabel(w.name) && <DemoBadge label={t('Minh họa','Demo')} />}</span>{w.tagline && <p>{c(w.tagline, w.taglineEn)}</p>}{!!n && <span className="m">{t(`${n} sản phẩm`, `${n} product${n > 1 ? 's' : ''}`)}</span>}</span></Link>;
}
export type CardPost = { slug: string; kind: string; title: string; titleEn: string; excerpt: string; excerptEn: string; body: string; craft: string; coverId: string | null; demo?: boolean; workshop?: { name: string; demo?: boolean } | null; author?: PublicAuthor | null };
export const byline = (p: CardPost) => p.workshop?.name ?? publicAuthorName(p.author);
export async function PostCard({ p, look = '' }: { p: CardPost; look?: '' | 'big' | 'row1' }) {
  const f = await getF(), { c, t } = f;
  return <Link className={`ac ${look}`} href={`/bai/${p.slug}`}><span className="im"><Photo id={p.coverId} craft={p.craft || 'khac'} alt="" /></span><span className="k">{kindName(f, p.kind)}</span><h3>{c(p.title, p.titleEn)}</h3>{look !== 'row1' && p.excerpt && <p>{c(p.excerpt, p.excerptEn)}</p>}<span className="m">{byline(p)}{(p.demo || p.workshop?.demo) && <DemoBadge label={t('Minh họa','Demo')} />}{minutes(p.body) > 1 && t(`, ${minutes(p.body)} phút đọc`, `, ${minutes(p.body)} min read`)}</span></Link>;
}
export function Crumbs({ items, label = 'Breadcrumb' }: { items: [string, string?][]; label?: string }) {
  return <nav className="crumb" aria-label={label}>{items.map(([x, h], i) => h ? <Link key={i} href={h}>{x}</Link> : <span key={i} aria-current="page">{x}</span>)}</nav>;
}
export const Empty = ({ title, text, children, craft }: { title: string; text?: string; children?: ReactNode; craft?: string }) => (
  <div className="empty">{craft && <span dangerouslySetInnerHTML={{ __html: artSvg(craft) }} />}<h2>{title}</h2>{text && <p className="muted">{text}</p>}{children}</div>
);
export const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n} / 5 ★`}>{'★'.repeat(Math.round(n))}<span style={{ color: '#c3cadb' }}>{'★'.repeat(5 - Math.round(n))}</span></span>;
export async function Qr({ text, size = 200, label }: { text: string; size?: number; label: string }) {
  const svg = await QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#131a36', light: '#ffffff' } });
  return <span role="img" aria-label={label} style={{ display: 'block', width: size, maxWidth: '100%' }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
export const Kv = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="kv">{rows.filter(([, v]) => v !== '' && v != null).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
export const Msg = ({ kind = 'info', title, children }: { kind?: 'info' | 'ok' | 'warn' | 'err'; title?: string; children?: ReactNode }) => <div className={`msg ${kind}`}>{title && <b>{title}</b>}{children}</div>;
export const statusKind = (s: string) => ({ approved: 'ok', done: 'ok', active: 'ok', pending: 'warn', confirmed: '', shipping: '', rejected: 'bad', cancelled: 'off', suspended: 'bad', draft: 'off', archived: 'off' })[s] ?? '';
/** Biểu đồ cột một dãy số theo ngày. */
export function Bars({ data, label }: { data: { d: string; n: number }[]; label: string }) {
  const max = Math.max(4, ...data.map((x) => x.n)), W = 340, H = 130, w = W / data.length;
  const total = data.reduce((a, x) => a + x.n, 0);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + 20}`} width="100%" role="img" aria-label={`${label}: tổng ${total}`}>
      <path d={`M0 ${H}H${W}`} stroke="#d3dcee" /><path d={`M0 14H${W}`} stroke="#e6ebf5" /><text x="0" y="10">{max}</text>
      {data.map((x, i) => { const h = (x.n / max) * (H - 14); return <g key={x.d}><title>{`${x.d}: ${x.n}`}</title><rect x={i * w} y="14" width={w} height={H - 14} fill="transparent" />{x.n > 0 && <rect x={i * w + 1} y={H - h} width={Math.max(2, w - 2)} height={h} rx={Math.min(3, h / 2)} fill="#3B56A8" />}</g>; })}
      <text x="0" y={H + 15}>{data[0]?.d}</text><text x={W} y={H + 15} textAnchor="end">{data.at(-1)?.d}</text>
    </svg>
  );
}
