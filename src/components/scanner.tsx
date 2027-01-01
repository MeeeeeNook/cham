'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCamera } from './camera';
import { Icon } from './icon';
import { useF } from './lang';

/** Đọc đường dẫn của tem, trả về trang tương ứng trong ứng dụng. */
export function route(text: string): string | null {
  const t = text.trim();
  try {
    const u = new URL(t);
    const m = /^\/p\/([0-9A-Za-z-]{8,14})$/.exec(u.pathname);
    if (m) { const chu = u.searchParams.get('chu'); return `/p/${m[1].toUpperCase().replace(/-/g, '')}${chu ? `?chu=${encodeURIComponent(chu)}` : ''}`; }
    if (u.pathname === '/t' && u.searchParams.has('e')) return `/t${u.search}`;
    if (/^\/(nhan-qua|xuong\/moi)\/[\w-]+$/.test(u.pathname) && u.host === location.host) return u.pathname;
    return null;
  } catch { const c = t.toUpperCase().replace(/[^0-9A-Z]/g, ''); return c.length === 10 ? `/p/${c}` : null; }
}
export function Scanner() {
  const { t } = useF();
  const router = useRouter();
  const [msg, setMsg] = useState(''), [typed, setTyped] = useState('');
  const gone = useRef(false);
  useEffect(() => { gone.current = false; }, []);
  const go = useCallback((text: string) => {
    if (gone.current) return true;
    const to = route(text);
    if (!to) { setMsg(t('Mã này không phải tem CHẠM.', 'This is not a CHẠM tag.')); return false; }
    gone.current = true; navigator.vibrate?.(60);
    if (to.startsWith('/t?')) location.href = to; else router.push(to.startsWith('/p/') && !to.includes('?') ? `${to}?q=1` : to);
    return true;
  }, [router, t]);
  const { video, state, torch, flip, photo: read } = useCamera(go);
  async function photo(f?: File) {
    if (!f) return;
    setMsg(t('Đang đọc ảnh…', 'Reading the photo…'));
    const hit = await read(f); if (!hit) setMsg(t('Không thấy mã QR trong ảnh. Chụp gần và rõ hơn.', 'No QR code in this photo. Move closer and keep it sharp.')); else if (go(hit)) setMsg('');
  }
  return <div className="scn"><div className="cam">{state !== 'none' && state !== 'denied' ? <video ref={video} className={state === 'on' ? 'on' : ''} poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" playsInline muted aria-hidden="true" /> : <div className="nocam"><Icon n="scan" s={44} /><p>{state === 'denied' ? t('Trình duyệt đang chặn camera. Cho phép camera trong cài đặt của trang này rồi tải lại.', 'Your browser is blocking the camera. Allow it in the site settings, then reload.') : t('Máy này không mở được camera. Bạn gõ số hộ chiếu, chọn ảnh có mã QR, hoặc dùng điện thoại quét.', 'No camera here. Type the passport number, choose a photo of the QR code, or use your phone.')}</p></div>}
      {(state === 'on' || state === 'start') && <div className="aim" />}{torch !== null && <button className="ic" aria-pressed={torch} aria-label={torch ? t('Tắt đèn', 'Light off') : t('Bật đèn', 'Light on')} onClick={flip}><Icon n="light" /></button>}</div>
    <div className="stack" style={{ gap: 14, alignContent: 'start' }}><p aria-live="polite" className={msg ? 'msg warn' : 'muted'}>{msg || (state === 'start' ? t('Đang mở camera…', 'Opening the camera…') : t('Đưa mã QR vào khung. Tem NFC thì áp lưng điện thoại vào tem, không cần mở trang này.', 'Point at the QR code. For an NFC tag, touch your phone to it; you do not need this page.'))}</p>
      <form className="stack s" onSubmit={(e) => { e.preventDefault(); if (!route(typed)) setMsg(t('Số hộ chiếu gồm 10 ký tự, in dưới mã QR.', 'The passport number has 10 characters, printed under the QR code.')); else go(typed); }}><label className="legend" htmlFor="so">{t('Hoặc gõ số hộ chiếu, 10 ký tự', 'Or type the passport number, 10 characters')}</label><div className="row"><input id="so" className="in grow" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="ABCDE-12345" autoCapitalize="characters" autoComplete="off" autoCorrect="off" enterKeyHint="go" /><button className="btn">{t('Xem', 'Open')}</button></div></form>
      <label className="btn alt" style={{ justifySelf: 'start' }}><Icon n="camera" s={19} />{t('Chọn ảnh có mã QR', 'Choose a photo of a QR code')}<input type="file" accept="image/*" className="sr" onChange={(e) => { photo(e.target.files?.[0]).catch(() => setMsg(t('Không đọc được ảnh này.', 'This photo could not be read.'))); e.target.value = ''; }} /></label></div></div>;
}
