import Link from 'next/link';
import type { ReactNode } from 'react';
import QRCode from 'qrcode';
import { artSvg, hasArt } from '@/lib/art';
import { money } from '@/lib/format';
import { Back } from './client';
import { Icon } from './icon';

export function Bar({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return <header className="bar">{back && <Back href={back} />}<h1>{title}</h1>{children}</header>;
}
export function Photo({ id, craft, alt = '', eager }: { id?: string | null; craft: string; alt?: string; eager?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (id) return <img src={`/anh/${id}`} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />;
  if (hasArt(craft)) return <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: artSvg(craft) }} />;
  return <span style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', color: 'var(--cham-l)', background: 'var(--wash)' }}><Icon n="box" s={30} /></span>;
}
export const Thumb = (p: { id?: string | null; craft: string }) => <span className="thumb"><Photo {...p} /></span>;
export type CardProduct = { id: string; name: string; craft: string; price: number | null; forSale: boolean; stock: number; images: { imageId: string }[]; workshop: { name: string; province: string; demo: boolean } };
export function ProductCard({ p }: { p: CardProduct }) {
  return (
    <Link className="prod" href={`/san-pham/${p.id}`}>
      <span className="ph"><Photo id={p.images[0]?.imageId} craft={p.craft} alt={p.name} /></span>
      <h3>{p.name}</h3>
      <span className="small muted">{p.workshop.name}{p.workshop.demo ? ' (mẫu)' : ''}</span>
      <span className="b num">{!p.forSale || p.price == null ? 'Chỉ trưng bày' : p.stock > 0 ? money(p.price) : `${money(p.price)}, hết hàng`}</span>
    </Link>
  );
}
export const Empty = ({ title, text, children, craft }: { title: string; text?: string; children?: ReactNode; craft?: string }) => (
  <div className="empty">{craft && <span dangerouslySetInnerHTML={{ __html: artSvg(craft) }} />}<h2>{title}</h2>{text && <p className="muted">{text}</p>}{children}</div>
);
export const Stars = ({ n }: { n: number }) => <span className="stars" role="img" aria-label={`${n} trên 5 sao`}>{'★'.repeat(Math.round(n))}<span style={{ color: '#c3cadb' }}>{'★'.repeat(5 - Math.round(n))}</span></span>;
export async function Qr({ text, size = 200, label }: { text: string; size?: number; label: string }) {
  const svg = await QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#131a36', light: '#ffffff' } });
  return <span role="img" aria-label={label} style={{ display: 'block', width: size, maxWidth: '100%' }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
export const Kv = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="kv">{rows.filter(([, v]) => v !== '' && v != null).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
export const Msg = ({ kind = 'info', title, children }: { kind?: 'info' | 'ok' | 'warn' | 'err'; title?: string; children?: ReactNode }) => <div className={`msg ${kind}`}>{title && <b>{title}</b>}{children}</div>;
export const statusKind = (s: string) => ({ approved: 'ok', done: 'ok', active: 'ok', pending: 'warn', confirmed: '', shipping: '', rejected: 'bad', cancelled: 'off', suspended: 'bad', draft: 'off', archived: 'off' })[s] ?? '';
export const Pager = ({ page, more, href }: { page: number; more: boolean; href: (p: number) => string }) => (page > 1 || more ? (
  <div className="btns">{page > 1 && <Link className="btn alt" href={href(page - 1)}>Trang trước</Link>}{more && <Link className="btn alt" href={href(page + 1)}>Trang sau</Link>}</div>
) : null);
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
