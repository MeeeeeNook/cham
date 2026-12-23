'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './icon';
import { shrink } from './client';

type Detector = { detect(s: CanvasImageSource): Promise<{ rawValue: string }[]> };
/** Đọc đường dẫn của tem, trả về trang tương ứng trong ứng dụng. */
function route(text: string): string | null {
  const t = text.trim();
  try {
    const u = new URL(t);
    const m = /^\/p\/([0-9A-Za-z-]{8,14})$/.exec(u.pathname);
    if (m) return `/p/${m[1].toUpperCase().replace(/-/g, '')}`;
    if (u.pathname === '/t' && u.searchParams.has('e')) return `/t${u.search}`;
    if (/^\/(nhan-qua|xuong\/moi)\/[\w-]+$/.test(u.pathname) && u.host === location.host) return u.pathname;
    return null;
  } catch { const c = t.toUpperCase().replace(/[^0-9A-Z]/g, ''); return c.length === 10 ? `/p/${c}` : null; }
}
export function Scanner() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const [state, setState] = useState<'start' | 'on' | 'denied' | 'none'>('start');
  const [msg, setMsg] = useState(''), [torch, setTorch] = useState<boolean | null>(null), [typed, setTyped] = useState('');
  const gone = useRef(false);
  const go = useCallback((text: string) => {
    if (gone.current) return true;
    const to = route(text);
    if (!to) { setMsg('Mã này không phải tem CHẠM.'); return false; }
    gone.current = true; navigator.vibrate?.(60);
    if (to.startsWith('/t?')) location.href = to; else router.push(to);
    return true;
  }, [router]);
  const decode = useRef<((s: HTMLCanvasElement) => Promise<string | null>) | null>(null);
  const reader = useCallback(async () => {
    if (decode.current) return decode.current;
    const BD = (window as unknown as { BarcodeDetector?: { new (o: object): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
    if (BD && (await BD.getSupportedFormats().catch(() => [] as string[])).includes('qr_code')) { const d = new BD({ formats: ['qr_code'] }); decode.current = async (c) => (await d.detect(c).catch(() => []))[0]?.rawValue ?? null; }
    else { const { default: jsQR } = await import('jsqr'); decode.current = async (c) => { const i = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height); return jsQR(i.data, c.width, c.height)?.data ?? null; }; }
    return decode.current;
  }, []);
  useEffect(() => {
    let stop = false, stream: MediaStream | null = null;
    gone.current = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setState('none');
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } }); }
      catch (e) { if (!stop) setState((e as DOMException).name === 'NotAllowedError' ? 'denied' : 'none'); return; }
      if (stop || !video.current) return stream.getTracks().forEach((t) => t.stop());
      const v = video.current; v.srcObject = stream; await v.play().catch(() => {});
      track.current = stream.getVideoTracks()[0];
      if ('torch' in (track.current.getCapabilities?.() ?? {})) setTorch(false);
      setState('on');
      const read = await reader(), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!;
      const tick = async () => {
        if (stop || gone.current) return;
        if (v.videoWidth && !document.hidden) {
          const s = Math.min(v.videoWidth, v.videoHeight), n = Math.min(640, s);
          c.width = c.height = n; g.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, n, n);
          const t = await read(c); if (t && go(t)) return;
        }
        setTimeout(tick, 140);
      };
      tick();
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [go, reader]);
  async function photo(f?: File) {
    if (!f) return;
    setMsg('Đang đọc ảnh…');
    const b = await createImageBitmap(await shrink(f, 1400)), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d')!.drawImage(b, 0, 0);
    const t = await (await reader())(c); if (!t) setMsg('Không thấy mã QR trong ảnh. Chụp gần và rõ hơn.'); else if (go(t)) setMsg('');
  }
  return <main className="scan"><h1 className="sr">Quét tem</h1>{state !== 'none' && state !== 'denied' && <video ref={video} playsInline muted aria-hidden="true" />}
    <div className="ui"><div className="between"><button className="ic" aria-label="Đóng" onClick={() => (document.referrer.startsWith(location.origin) && history.length > 1 ? router.back() : router.push('/kham-pha'))}><Icon n="cross" /></button>{torch !== null && <button className="ic" aria-pressed={torch} aria-label={torch ? 'Tắt đèn' : 'Bật đèn'} style={torch ? { background: '#fff', color: 'var(--cham)' } : undefined} onClick={async () => { await track.current?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }); setTorch(!torch); }}><Icon n="light" /></button>}</div>
      {(state === 'on' || state === 'start') && <div className="aim" />}
      <div className="panel"><p aria-live="polite" className={msg ? 'b' : ''}>{msg || (state === 'denied' ? 'Trình duyệt đang chặn camera. Cho phép camera trong cài đặt trang này, hoặc gõ mã bên dưới.' : state === 'none' ? 'Thiết bị này không mở được camera. Gõ mã hoặc chọn ảnh chụp tem.' : state === 'start' ? 'Đang mở camera…' : 'Đưa mã QR vào khung. Tem NFC thì chỉ cần áp điện thoại vào tem, không cần mở màn này.')}</p>
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (!route(typed)) setMsg('Mã hộ chiếu gồm 10 ký tự, in dưới mã QR.'); else go(typed); }}><input className="in grow" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Gõ mã 10 ký tự" aria-label="Mã hộ chiếu" autoCapitalize="characters" autoComplete="off" autoCorrect="off" enterKeyHint="go" /><button className="btn">Xem</button></form>
        <label className="btn alt sm">Chọn ảnh có mã QR<input type="file" accept="image/*" className="sr" onChange={(e) => { photo(e.target.files?.[0]).catch(() => setMsg('Không đọc được ảnh này.')); e.target.value = ''; }} /></label></div></div></main>;
}
