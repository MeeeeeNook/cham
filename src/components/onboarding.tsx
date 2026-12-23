'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Icon, Seal, Stamp } from './icon';
import { LangSwitch, useF } from './lang';

const seen = () => { document.cookie = 'cham_ob=1;path=/;max-age=31536000;samesite=lax'; };
/** Ba màn chào cho người mới. Quét tem thì vào thẳng hộ chiếu, không phải qua đây. */
export function Onboarding() {
  const { t } = useF();
  const [i, setI] = useState(0);
  const x0 = useRef(0);
  const go = (n: number) => setI(Math.min(2, Math.max(0, n)));
  const free = [t('Quét QR, chạm NFC', 'Scan QR codes, tap NFC tags'), t('Xem nghệ nhân, chất liệu, cách làm', 'See the maker, materials and process'), t('Báo món đồ đáng ngờ', 'Report a suspicious piece')];
  const more = [t('Đứng tên món đồ, giữ trong tủ đồ', 'Put pieces in your name, in your collection'), t('Được báo khi tem bị thu hồi', 'Hear when a tag is recalled'), t('Tặng hoặc bán lại kèm hộ chiếu', 'Give or resell with the passport'), t('Đặt mua thẳng từ người làm', 'Order straight from the maker')];
  const Item = ({ s }: { s: string }) => <li><span className="tick"><Icon n="check" s={17} /></span>{s}</li>;
  const next = <button className="btn full" onClick={() => go(i + 1)}>{t('Tiếp tục', 'Continue')}</button>;
  return (
    <main className="ob" onTouchStart={(e) => { x0.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - x0.current; if (Math.abs(d) > 55) go(i + (d < 0 ? 1 : -1)); }}>
      <div className="between"><span className="logo"><Seal />CHẠM</span><LangSwitch /></div>
      <div className="ob-body" key={i}>
        {i === 0 && <><div className="ob-pic"><img src="/mau/binh-1.jpg" alt="" /><span className="ob-stamp"><Stamp top={t('LÀNG GỐM ĐÃ ĐÓNG DẤU', 'STAMPED AT THE KILN')} bottom="CHẠM" /></span></div>
          <h1>{t('Chạm vào món đồ, gặp người làm ra nó', 'Touch a piece, meet its maker')}</h1><p>{t('Mỗi món thủ công trên CHẠM có một hộ chiếu riêng: ai làm, ở làng nào, bằng chất liệu gì.', 'Every handmade piece on CHẠM carries its own passport: who made it, in which village, from what.')}</p></>}
        {i === 1 && <><h1>{t('Quét tem thì không cần tài khoản', 'No account needed to scan')}</h1><ul className="ob-list">{free.map((s) => <Item key={s} s={s} />)}</ul>
          <div className="card stack"><h2>{t('Có tài khoản, bạn được thêm', 'With a free account you also')}</h2><ul className="ob-list">{more.map((s) => <Item key={s} s={s} />)}</ul></div></>}
        {i === 2 && <><h1>{t('Bạn muốn làm gì trước?', 'Where would you like to start?')}</h1><div className="list" onClick={seen}>
          {([['/quet', 'scan', t('Quét một tem', 'Scan a tag'), t('Tôi đang cầm món đồ trên tay', 'I have a piece in my hand')], ['/kham-pha', 'shop', t('Xem đồ thủ công', 'Browse crafts'), t('Dạo một vòng, chưa cần đăng nhập', 'Look around, no sign-in')], ['/dang-ky', 'user', t('Tạo tài khoản', 'Create an account'), t('Để giữ đồ và đặt mua', 'To keep pieces and order')], ['/xuong', 'store', t('Tôi là chủ cơ sở', 'I run a workshop'), t('Cấp hộ chiếu và bán hàng', 'Issue passports and sell')]] as const).map(([h, ic, a, b]) => <Link key={h} href={h}><span style={{ color: 'var(--cham)' }}><Icon n={ic} s={26} /></span><span className="grow"><b className="b">{a}</b><span className="small muted" style={{ display: 'block' }}>{b}</span></span><Icon n="next" s={20} /></Link>)}
        </div></>}
      </div>
      <div className="stack">
        <div className="ob-dots" role="group" aria-label={t(`Màn ${i + 1} trên 3`, `Screen ${i + 1} of 3`)}>{[0, 1, 2].map((n) => <button key={n} aria-label={t(`Màn ${n + 1}`, `Screen ${n + 1}`)} aria-current={n === i ? 'step' : undefined} onClick={() => go(n)} />)}</div>
        {i < 2 && next}{i < 2 ? <Link className="link" style={{ textAlign: 'center', padding: 10 }} href="/kham-pha" onClick={seen}>{t('Bỏ qua', 'Skip')}</Link> : <p className="small muted" style={{ textAlign: 'center' }}>{t('Một tài khoản dùng được cho cả mua hàng và cơ sở.', 'One account works for both shopping and your workshop.')}</p>}
      </div>
    </main>
  );
}
