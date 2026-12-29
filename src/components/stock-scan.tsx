'use client';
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
  const hint = mode === 'xem' ? t('Quét tem của món muốn xem.', 'Scan the piece you want to open.') : mode === 'nhap' ? t('Quét lần lượt từng món cất vào.', 'Scan each piece as you store it.') : mode === 'xuat' ? t('Quét từng món mang đi.', 'Scan each piece as it leaves.') : t('Quét hết những món đang có trước mặt.', 'Scan every piece you can see.');
  return <div className="sscan">
    <div className="cam">{state === 'denied' || state === 'none' ? <div className="nocam"><Icon n="scan" s={40} /><p>{state === 'denied' ? t('Máy đang chặn camera. Cho phép camera trong cài đặt rồi mở lại trang này.', 'The camera is blocked. Allow it in settings, then reopen this page.') : t('Máy này không mở được camera. Gõ mã in dưới tem cũng được.', 'No camera here. You can type the code printed under the tag.')}</p></div> : <><video ref={video} playsInline muted aria-hidden="true" /><div className="aim" /></>}{torch !== null && <button type="button" className="ic" aria-pressed={torch} aria-label={torch ? t('Tắt đèn', 'Light off') : t('Bật đèn', 'Light on')} onClick={flip}><Icon n="light" /></button>}</div>
    <p aria-live="polite" className={msg ? 'msg warn' : good ? 'msg ok' : 'muted'}>{msg || good || (busy ? t('Đang xem…', 'Checking…') : hint)}</p>
    <form className="row" onSubmit={(e) => { e.preventDefault(); const c = typed.toUpperCase().replace(/[^0-9A-Z]/g, ''); if (c.length !== 10) return setMsg(t('Mã gồm 10 ký tự, in dưới tem.', 'The code has 10 characters, printed under the tag.')); seen.current.delete(c); add('code', c); setTyped(''); }}><input className="in grow" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('Hoặc gõ mã dưới tem', 'Or type the code')} aria-label={t('Mã 10 ký tự dưới tem', '10-character code under the tag')} autoCapitalize="characters" autoComplete="off" autoCorrect="off" enterKeyHint="go" /><button className="btn alt">{mode === 'xem' ? t('Xem', 'Open') : t('Thêm', 'Add')}</button></form>
    {mode !== 'xem' && list.length > 0 && <Form action={mode === 'kiem' ? finishCheck : moveStock} hidden={{ w, codes: list.map((x) => x.code).join(','), kind: mode === 'xuat' ? 'out' : 'in' }} onDone={(r) => { if (r.ok) { clear(); setMsg(''); setGood(r.ok); } }}>
      <div className="list">{list.map((p) => <div key={p.code}><span className="grow"><b className="b">{p.name}</b><span className="small muted" style={{ display: 'block' }}>{t(`Số ${p.serial}`, `No. ${p.serial}`)}{p.place ? `, ${p.place}` : ''}</span></span><button type="button" className="ic" aria-label={t(`Bỏ ${p.name} số ${p.serial}`, `Remove ${p.name} no. ${p.serial}`)} onClick={() => drop(p.code)}><Icon n="cross" s={18} /></button></div>)}</div>
      {mode === 'xuat' ? <fieldset className="pickone"><legend className="legend">{t('Vì sao xuất?', 'Why is it leaving?')}</legend>{Object.entries(why).map(([k, v], i) => <label key={k}><input type="radio" name="why" value={k} defaultChecked={!i} /><span>{v}</span></label>)}</fieldset>
        : <label className="field"><span>{mode === 'kiem' ? t('Đang kiểm chỗ nào?', 'Which place are you checking?') : t('Cất ở đâu?', 'Where is it kept?')}</span><input className="in" name="place" list="cho-de" maxLength={60} placeholder={mode === 'kiem' ? t('Để trống là kiểm cả kho', 'Leave empty for everything') : t('Ví dụ: Kệ 2, cửa hàng Hàng Gai', 'Example: Shelf 2, Hàng Gai shop')} /><datalist id="cho-de">{places.map((x) => <option key={x} value={x} />)}</datalist></label>}
      <Submit>{mode === 'xuat' ? t(`Xuất ${list.length} món`, `Check out ${list.length}`) : mode === 'nhap' ? t(`Nhập ${list.length} món`, `Store ${list.length}`) : t(`Xong, đối chiếu ${list.length} món`, `Done, compare ${list.length}`)}</Submit></Form>}
  </div>;
}
