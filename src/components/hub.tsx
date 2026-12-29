import Link from 'next/link';
import QRCode from 'qrcode';
import type { ReactNode } from 'react';
import { Icon, Weave } from './icon';

/** Con chip có dấu CHẠM, cuộn dây ăng ten chạy quanh. Cùng một hình với màn ghi chip trong app. */
export function ChipArt() {
  return <svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="49" fill="#1a275e" />{[45, 42, 39, 36, 33].map((r) => <circle key={r} r={r} fill="none" stroke="#8ea3d6" strokeWidth=".9" />)}<rect x="-21" y="-21" width="42" height="42" rx="6" fill="#c9372c" /><rect x="-17.4" y="-17.4" width="34.8" height="34.8" rx="3.4" fill="none" stroke="#fff" strokeWidth="1.4" /><g fill="#fff" fontFamily="'Phudu Variable',sans-serif" fontWeight="700" fontSize="14" textAnchor="middle"><text y="-1.4">CH</text><text y="12">ẠM</text></g></svg>;
}
/** Màn đầu trên điện thoại: tên, rồi ba việc làm nhiều nhất. Máy tính đã có thanh bên nên ẩn. */
export async function Hub({ title, sub, right, chip, tiles }: { title: string; sub: string; right?: ReactNode; chip: { href: string; t: string; s: string }; tiles: { href: string; icon: string; t: string; s: string }[] }) {
  return <header className="hub mb"><Weave id="hub" /><div className="between"><h1>{title}</h1>{right}</div><p>{sub}</p>
    <Link className="big" href={chip.href}><span><b>{chip.t}</b><small>{chip.s}</small></span><ChipArt /></Link>
    <div className="duo2">{await Promise.all(tiles.map(async (x) => <Link key={x.href} href={x.href}>{x.icon === 'qr' ? <span className="qrx" aria-hidden="true" dangerouslySetInnerHTML={{ __html: await QRCode.toString('https://cham-beta-steel.vercel.app/p/', { type: 'svg', margin: 0, color: { dark: '#8ea3d6', light: '#0000' } }) }} /> : <span className="icx"><Icon n={x.icon} s={92} /></span>}<b>{x.t}</b><small>{x.s}</small></Link>))}</div></header>;
}
