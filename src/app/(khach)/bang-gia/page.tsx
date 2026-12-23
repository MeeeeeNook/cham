import Link from 'next/link';
import { Bar } from '@/components/ui';
import { FREE_PASSPORTS, money, PLANS } from '@/lib/format';
export const metadata = { title: 'Bảng giá' };
export default function Page() {
  return <main className="page wide"><Bar title="Bảng giá cho cơ sở" back="/tai-khoan" /><div className="stack"><p>Người mua dùng miễn phí. Cơ sở mới được cấp thử {FREE_PASSPORTS} hộ chiếu, không cần trả tiền trước.</p>
    {Object.entries(PLANS).map(([k, p]) => <div key={k} className="card stack"><div className="between"><h2>{p.name}</h2><b className="num">{money(p.price)} một năm</b></div><p className="muted">{p.who}</p><ul className="stack s">{p.has.map((x) => <li key={x}>{x}</li>)}</ul></div>)}
    <p className="muted small">Bán hàng trên CHẠM: hoa hồng 8% trên tiền hàng của đơn hoàn tất. Chip NFC mua riêng.</p><Link className="btn" href="/xuong/mo">Mở cơ sở</Link></div></main>;
}
