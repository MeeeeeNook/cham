'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { pairShop } from '@/actions/stock';
import { pairWriter } from '@/actions/admin';
import { Sheet } from './client';
import { useF } from './lang';

/** App Android của CHẠM gắn đối tượng này vào trang. Trình duyệt thường thì không có. */
type App = { write(json: string): void; door(): void };
export const app = () => (typeof window === 'undefined' ? undefined : (window as unknown as { ChamApp?: App }).ChamApp);
/** Mở màn ghi chip của app. Ở trình duyệt thường thì chỉ cách mượn máy Android ghi bằng mã. */
export function ChipButton({ w, product, code, children, className = 'btn full' }: { w?: string; product?: string; code?: string; children: string; className?: string }) {
  const { t } = useF(), router = useRouter();
  const [inApp, setIn] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [pair, setPair] = useState('');
  useEffect(() => { setIn(!!app()); const f = () => router.refresh(); addEventListener('cham-ghi-xong', f); return () => removeEventListener('cham-ghi-xong', f); }, [router]);
  async function get() {
    setBusy(true); setErr('');
    const fd = new FormData(); if (w) fd.set('w', w);
    const r = await (w ? pairShop : pairWriter)(fd).catch(() => null); setBusy(false);
    if (!r?.data?.code) { setErr(r?.error ?? t('Mất kết nối. Thử lại.', 'You are offline. Try again.')); return ''; }
    return r.data.code;
  }
  if (inApp) return <div className="stack s"><button type="button" className={className} disabled={busy} onClick={async () => { const c = await get(); if (c) app()!.write(JSON.stringify({ code: c, product: product ?? '', passport: code ?? '' })); }}>{busy ? t('Đang mở…', 'Opening…') : children}</button>{err && <p className="msg err" role="alert">{err}</p>}</div>;
  return <Sheet title={w ? t('Ghi thẻ bằng máy Android', 'Write tags with an Android phone') : t('Ghi thẻ bằng máy Android', 'Write chips with an Android phone')} trigger={children} className={className}>
    <p>{t('Dùng app CHẠM trên máy Android có NFC. App tự nhận loại thẻ, hỏi lại rồi mới ghi. Máy đi mượn thì lấy mã, khỏi đăng nhập.', 'Use the CHẠM app on an Android phone with NFC. It recognises the tag and asks before writing. On a borrowed phone, use a code instead of signing in.')}</p>
    {pair ? <><p>{t('Mở app CHẠM, bấm Ghi thẻ bằng mã, rồi nhập:', 'Open the CHẠM app, tap Ghi thẻ bằng mã, then enter:')}</p><p className="num paircode">{pair}</p><p className="small muted">{t('Mã dùng một lần, trong 10 phút. Máy đó ghi được chip trong 24 giờ, không vào được tài khoản.', 'One use, within 10 minutes. That phone can write chips for 24 hours and cannot open your account.')}</p></>
      : <><a className="btn alt full" href="/cham-app.apk" download>{t('Tải app cho máy Android', 'Download the Android app')}</a><button type="button" className="btn full" disabled={busy} onClick={async () => setPair(await get())}>{busy ? t('Đang tạo…', 'Creating…') : t('Lấy mã cho máy mượn', 'Get a code for another phone')}</button></>}
    {err && <p className="msg err" role="alert">{err}</p>}</Sheet>;
}
/** Trong app: quay về màn chọn khu của xưởng hay khu quản trị. */
export function AppDoor() {
  const { t } = useF(), [on, set] = useState(false);
  useEffect(() => set(!!app()), []);
  return on ? <button type="button" className="btn alt full" onClick={() => app()!.door()}>{t('Đổi khu vực trong app', 'Switch area in the app')}</button> : null;
}
