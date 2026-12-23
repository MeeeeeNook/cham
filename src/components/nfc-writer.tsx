'use client';
import { useEffect, useRef, useState } from 'react';
import { Copy, Sheet } from './client';
type W = { write(m: { records: { recordType: string; data: string }[] }, o?: { signal: AbortSignal }): Promise<void> };
/** Ghi đường dẫn hộ chiếu vào thẻ NFC thường (NTAG213, 215, 216). Tiện để chạm mở, nhưng không chống sao chép. */
export function NfcWriter({ url }: { url: string }) {
  const [has, setHas] = useState(false), [msg, setMsg] = useState(''), stop = useRef<AbortController | null>(null);
  useEffect(() => { setHas('NDEFReader' in window); return () => stop.current?.abort(); }, []);
  return <Sheet title="Ghi vào thẻ NFC thường" trigger="Ghi vào thẻ NFC thường">
    <p>Thẻ NFC mua ở ngoài chạm vào cũng mở được hộ chiếu này. Thẻ thường chép lại được như mã QR, nên không dùng để chứng minh hàng thật.</p>
    {has ? <><button type="button" className="btn" onClick={async () => {
      stop.current?.abort(); stop.current = new AbortController(); setMsg('Áp thẻ vào mặt sau điện thoại, giữ yên…');
      try { await new (window as unknown as { NDEFReader: new () => W }).NDEFReader().write({ records: [{ recordType: 'url', data: url }] }, { signal: stop.current.signal }); setMsg('Đã ghi. Khóa màn hình rồi mở lại, chạm thẻ để thử.'); } catch { setMsg('Chưa ghi được. Bật NFC, giữ thẻ lâu hơn, hoặc thẻ đã bị khóa ghi.'); }
    }}>Ghi vào thẻ</button>{msg && <p className="msg info" role="status">{msg}</p>}</> : <>
      <p>Trình duyệt này không ghi được thẻ. Cách nhanh nhất là dùng Chrome trên điện thoại Android. Trên iPhone, tải ứng dụng NFC Tools, chọn Write, Add a record, URL rồi dán đường dẫn:</p>
      <p className="hash card" style={{ background: 'var(--wash)' }}>{url}</p><Copy text={url} className="btn">Chép đường dẫn</Copy></>}
  </Sheet>;
}
