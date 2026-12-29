'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { shrink } from './client';

type Detector = { detect(s: CanvasImageSource): Promise<{ rawValue: string }[]> };
type Read = (s: HTMLCanvasElement) => Promise<string | null>;
/** Bật camera và đọc mã QR liên tục. `on` trả true thì dừng hẳn, còn lại đọc tiếp. */
export function useCamera(on: (text: string) => boolean) {
  const video = useRef<HTMLVideoElement>(null), track = useRef<MediaStreamTrack | null>(null), decode = useRef<Read | null>(null), done = useRef(false);
  const [state, setState] = useState<'start' | 'on' | 'denied' | 'none'>('start'), [torch, setTorch] = useState<boolean | null>(null);
  const reader = useCallback(async () => {
    if (decode.current) return decode.current;
    const BD = (window as unknown as { BarcodeDetector?: { new (o: object): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
    if (BD && (await BD.getSupportedFormats().catch(() => [] as string[])).includes('qr_code')) { const d = new BD({ formats: ['qr_code'] }); decode.current = async (c) => (await d.detect(c).catch(() => []))[0]?.rawValue ?? null; }
    else { const { default: jsQR } = await import('jsqr'); decode.current = async (c) => { const i = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height); return jsQR(i.data, c.width, c.height)?.data ?? null; }; }
    return decode.current;
  }, []);
  useEffect(() => {
    let stop = false, stream: MediaStream | null = null;
    done.current = false;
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
        if (stop || done.current) return;
        if (v.videoWidth && !document.hidden) {
          const s = Math.min(v.videoWidth, v.videoHeight), n = Math.min(640, s);
          c.width = c.height = n; g.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, n, n);
          const hit = await read(c); if (stop) return; if (hit && on(hit)) { done.current = true; return; }
        }
        setTimeout(tick, 140);
      };
      tick();
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [on, reader]);
  const flip = async () => { await track.current?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }); setTorch(!torch); };
  /** Đọc mã trong một ảnh chọn từ máy. */
  const photo = async (f: File) => { const b = await createImageBitmap(await shrink(f, 1400)), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d')!.drawImage(b, 0, 0); return (await reader())(c); };
  return { video, state, torch, flip, photo };
}
