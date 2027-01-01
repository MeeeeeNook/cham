'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { findPiece, finishCheck, moveStock } from '@/actions/stock';
import { useCamera } from './camera';
import { Form, Submit } from './client';
import { Icon } from './icon';
import { useF } from './lang';
import { route } from './scanner';

type Mode = 'xem' | 'nhap' | 'xuat' | 'kiem';
type Piece = { code: string; name: string; serial: string; at: string; place: string };
type Nfc = { scan(o: { signal: AbortSignal }): Promise<void>; onreading: (e: { serialNumber: string }) => void };
/** Một màn quét cho bốn việc: xem một món, nhập, xuất, kiểm kho. Quét liên tục, xong mới bấm lưu một lần. */
export function StockScan({ w, mode, why, places }: { w: string; mode: Mode; why: Record<string, string>; places: string[] }) {
  const { t } = useF(), router = useRouter();
  const [list, setList] = useState<Piece[]>([]), [msg, setMsg] = useState(''), [good, setGood] = useState(''), [typed, setTyped] = useState(''), [busy, setBusy] = useState(false);
  const seen = useRef(new Map<string, number>()), have = useRef(new Set<string>());
  const add = useCallback(async (key: 'code' | 'uid', v: string) => {
    // Camera đọc một tem nhiều lần liền, nên bỏ qua mã vừa đọc trong vài giây.
    const now = Date.now(); if (now - (seen.current.get(v) ?? 0) < 4000) return; seen.current.set(v, now);
    if (have.current.has(v)) { setMsg(t('Món này quét rồi.', 'Already scanned.')); return; }
    setBusy(true);
    const fd = new FormData(); fd.set('w', w); fd.set(key, v);
    const r = await findPiece(fd).catch(() => ({ error: t('Mất kết nối. Quét lại món này.', 'You are offline. Scan this piece again.') } as { error?: string; data?: Record<string, string> }));
    setBusy(false);
    if (r.error || !r.data) { navigator.vibrate?.([60, 60, 60]); setMsg(r.error ?? ''); return; }
    const p = r.data as unknown as Piece;
    if (mode === 'xem') { navigator.vibrate?.(60); router.push(`/xuong/${w}/ho-chieu/${p.code}`); return; }
    have.current.add(v); if (have.current.has(p.code) && v !== p.code) return; have.current.add(p.code);
    const no = mode === 'xuat' ? p.at !== 'in' : p.at === 'owned' || p.at === 'recalled';
    if (no && mode !== 'kiem') { navigator.vibrate?.([60, 60, 60]); setMsg(p.at === 'owned' ? t(`${p.name} số ${p.serial} đã có người mua đứng tên.`, `${p.name} no. ${p.serial} already has an owner.`) : p.at === 'recalled' ? t(`${p.name} số ${p.serial} đã bị thu hồi.`, `${p.name} no. ${p.serial} was recalled.`) : t(`${p.name} số ${p.serial} đã xuất kho từ trước.`, `${p.name} no. ${p.serial} has already left.`)); return; }
    navigator.vibrate?.(60); setMsg(''); setGood(''); setList((l) => [p, ...l]);
  }, [mode, router, t, w]);
  const on = useCallback((text: string) => {
    const to = route(text), m = /^\/p\/([0-9A-Z]{10})/.exec(to ?? '');
    if (m) add('code', m[1]); else setMsg(to ? t('Tem NFC thì áp lưng máy vào, đừng quét bằng camera.', 'Touch the phone to an NFC tag instead.') : t('Mã này không phải tem CHẠM.', 'This is not a CHẠM tag.'));
    return false;
  }, [add, t]);
  const { video, state, torch, flip } = useCamera(on);
  // Máy đọc được NFC thì áp chip cũng tính như quét.
  useEffect(() => {
    if (!('NDEFReader' in window)) return;
    const stop = new AbortController(), r = new (window as unknown as { NDEFReader: new () => Nfc }).NDEFReader();
    r.onreading = (e) => add('uid', e.serialNumber.replace(/:/g, '').toUpperCase());
    r.scan({ signal: stop.signal }).catch(() => {});
    return () => stop.abort();
  }, [add]);
  const drop = (c: string) => { have.current.clear(); setList((l) => { const n = l.filter((x) => x.code !== c); n.forEach((x) => have.current.add(x.code)); return n; }); seen.current.delete(c); };
  const clear = () => { have.current.clear(); seen.current.clear(); setList([]); };
  const [typing, setTyping] = useState(false), [nfc, setNfc] = useState(false);
  useEffect(() => setNfc('NDEFReader' in window), []);
  const title = mode === 'xem' ? t('Quét tem', 'Scan') : mode === 'nhap' ? t('Nhập kho', 'Store') : mode === 'xuat' ? t('Xuất kho', 'Check out') : t('Kiểm kho', 'Count stock');
  const off = state === 'denied' || state === 'none', open = typing || off;
  const note = msg || good || (busy ? t('Đang xem…', 'Checking…') : off ? (state === 'denied' ? t('Máy đang chặn camera. Mở quyền trong cài đặt, hoặc gõ mã.', 'The camera is blocked. Allow it in settings, or type the code.') : t('Không mở được camera. Gõ mã in dưới tem.', 'No camera here. Type the code under the tag.')) : nfc ? t('Đưa mã QR vào khung hoặc áp thẻ NFC', 'Point at the QR code or touch an NFC tag') : t('Đưa mã QR vào khung', 'Point at the QR code'));
  return <main className="scanpg">
    <div className="view"><video ref={video} className={state === 'on' ? 'on' : ''} poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" playsInline muted aria-hidden="true" />
      <header><Link href={`/xuong/${w}/${mode === 'xem' ? '' : 'kho'}`} className="ic" aria-label={t('Quay lại', 'Back')}><Icon n="back" /></Link><h1>{title}</h1>{torch !== null && <button type="button" className="ic" aria-pressed={torch} aria-label={torch ? t('Tắt đèn', 'Light off') : t('Bật đèn', 'Light on')} onClick={flip}><Icon n="light" /></button>}</header>
      {!off && <svg className="aim" viewBox="0 0 100 100" aria-hidden="true"><path d="M2 24V12A10 10 0 0 1 12 2H24M76 2H88A10 10 0 0 1 98 12V24M98 76V88A10 10 0 0 1 88 98H76M24 98H12A10 10 0 0 1 2 88V76" /></svg>}
      <p aria-live="polite" className={msg ? 'bad' : good ? 'ok' : ''}>{note}</p>
      {!open && <button type="button" className="type" onClick={() => setTyping(true)}>{t('Gõ mã', 'Type the code')}</button>}</div>
    {(open || list.length > 0) && <div className="tray">
    {open && <form className="row" onSubmit={(e) => { e.preventDefault(); const c = typed.toUpperCase().replace(/[^0-9A-Z]/g, ''); if (c.length !== 10) return setMsg(t('Mã gồm 10 ký tự, in dưới tem.', 'The code has 10 characters, printed under the tag.')); seen.current.delete(c); add('code', c); setTyped(''); }}><input className="in grow" autoFocus={typing} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('Mã 10 ký tự', '10-character code')} aria-label={t('Mã 10 ký tự dưới tem', '10-character code under the tag')} autoCapitalize="characters" autoComplete="off" autoCorrect="off" enterKeyHint="go" /><button className="btn">{mode === 'xem' ? t('Xem', 'Open') : t('Thêm', 'Add')}</button></form>}
    {mode !== 'xem' && list.length > 0 && <Form action={mode === 'kiem' ? finishCheck : moveStock} hidden={{ w, codes: list.map((x) => x.code).join(','), kind: mode === 'xuat' ? 'out' : 'in' }} onDone={(r) => { if (r.ok) { clear(); setMsg(''); setGood(r.ok); } }}>
      <div className="list">{list.map((p) => <div key={p.code}><span className="grow"><b className="b">{p.name}</b><span className="small muted" style={{ display: 'block' }}>{t(`Số ${p.serial}`, `No. ${p.serial}`)}{p.place ? `, ${p.place}` : ''}</span></span><button type="button" className="ic" aria-label={t(`Bỏ ${p.name} số ${p.serial}`, `Remove ${p.name} no. ${p.serial}`)} onClick={() => drop(p.code)}><Icon n="cross" s={18} /></button></div>)}</div>
      {mode === 'xuat' ? <fieldset className="pickone"><legend className="legend">{t('Vì sao xuất?', 'Why is it leaving?')}</legend>{Object.entries(why).map(([k, v], i) => <label key={k}><input type="radio" name="why" value={k} defaultChecked={!i} /><span>{v}</span></label>)}</fieldset>
        : <label className="field"><span>{mode === 'kiem' ? t('Đang kiểm chỗ nào?', 'Which place are you checking?') : t('Cất ở đâu?', 'Where is it kept?')}</span><input className="in" name="place" list="cho-de" maxLength={60} placeholder={mode === 'kiem' ? t('Để trống là kiểm cả kho', 'Leave empty for everything') : t('Ví dụ: Kệ 2, cửa hàng Hàng Gai', 'Example: Shelf 2, Hàng Gai shop')} /><datalist id="cho-de">{places.map((x) => <option key={x} value={x} />)}</datalist></label>}
      <Submit>{mode === 'xuat' ? t(`Xuất ${list.length} món`, `Check out ${list.length}`) : mode === 'nhap' ? t(`Nhập ${list.length} món`, `Store ${list.length}`) : t(`Xong, đối chiếu ${list.length} món`, `Done, compare ${list.length}`)}</Submit></Form>}</div>}
  </main>;
}
