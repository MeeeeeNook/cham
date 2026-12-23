'use client';
import { useF } from '@/components/lang';
import { useEffect, useRef, useState } from 'react';
type R = { scan(o?: { signal: AbortSignal }): Promise<void>; onreading: (e: { serialNumber: string }) => void };
/** Android Chrome đọc được số chip bằng Web NFC. iPhone chưa hỗ trợ nên ẩn nút. */
export function NfcReader() {
  const { T } = useF();
  const [has, setHas] = useState(false), [msg, setMsg] = useState(''), ref = useRef<HTMLDivElement>(null), stop = useRef<AbortController | null>(null);
  useEffect(() => { setHas('NDEFReader' in window); return () => stop.current?.abort(); }, []);
  if (!has) return null;
  return <div ref={ref} className="stack s"><button type="button" className="btn alt" onClick={async () => {
    try {
      const r = new (window as unknown as { NDEFReader: new () => R }).NDEFReader(); stop.current = new AbortController();
      r.onreading = (e) => { const i = ref.current?.closest('form')?.elements.namedItem('uid') as HTMLInputElement | null; if (i) i.value = e.serialNumber.replace(/:/g, '').toUpperCase(); setMsg(T("Đã đọc số chip.")); stop.current?.abort(); };
      await r.scan({ signal: stop.current.signal }); setMsg(T("Áp mặt sau điện thoại vào tem…"));
    } catch { setMsg(T("Chưa đọc được. Bật NFC trong cài đặt điện thoại, hoặc gõ số chip.")); }
  }}>{T("Đọc số chip bằng điện thoại")}</button>{msg && <p className="small" role="status">{msg}</p>}</div>;
}
