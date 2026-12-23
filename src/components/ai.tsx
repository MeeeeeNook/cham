'use client';
import Link from 'next/link';
import { useRef, useState, useTransition } from 'react';
import { draftText, identify } from '@/actions/ai';
import { craftName } from '@/lib/format';
import { Field, Form, Sheet, shrink, Submit } from './client';
import { Icon } from './icon';

const dataUrl = (b: Blob) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(b); });
export function Identify() {
  const [src, setSrc] = useState(''), [err, setErr] = useState(''), [d, setD] = useState<Record<string, string> | null>(null);
  const [busy, start] = useTransition();
  function pick(f?: File) {
    if (!f) return;
    setErr(''); setD(null);
    start(async () => {
      try {
        const url = await dataUrl(await shrink(f, 900));
        setSrc(url);
        const fd = new FormData(); fd.set('image', url);
        const r = await identify(fd);
        if (r.error) setErr(r.error); else setD(r.data ?? null);
      } catch { setErr('Không gửi được ảnh. Kiểm tra mạng rồi thử lại.'); }
    });
  }
  return <div className="stack">
    {src ? <img src={src} alt="Ảnh bạn vừa chọn" style={{ borderRadius: 16, width: '100%', maxHeight: 420, objectFit: 'cover' }} /> : <p>Chụp rõ một món đồ, đủ sáng, nền đơn giản.</p>}
    <label className="btn" style={busy ? { opacity: .55 } : undefined}><Icon n="camera" />{busy ? 'Đang xem ảnh…' : src ? 'Chụp món khác' : 'Chụp hoặc chọn ảnh'}<input className="sr" type="file" accept="image/*" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
    <div aria-live="polite" className="stack">{err && <p className="msg err">{err}</p>}
      {d && <div className="card stack"><div><h2>{d.name}</h2><p className="muted">{craftName(d.craft)}, độ chắc chắn {d.confidence}</p></div><p>{d.clues}</p><div className="msg info"><b>Nên hỏi người bán</b>{d.ask}</div><Link className="btn alt" href={`/tim?nghe=${d.craft}`}>Xem đồ {craftName(d.craft).toLowerCase()} trên CHẠM</Link></div>}</div>
    <p className="small muted">AI chỉ gợi ý từ ảnh, có thể sai và không phân biệt được hàng thật hay nhái. Ảnh được gửi tới dịch vụ AI để xử lý, CHẠM không lưu lại.</p></div>;
}
/** Kể vài ý, AI viết thành hồ sơ rồi điền vào biểu mẫu đang mở. */
export function WriteHelp({ w }: { w: string }) {
  const at = useRef<HTMLSpanElement>(null);
  const [done, setDone] = useState(false);
  const form = () => at.current?.closest('.pform')?.querySelector('form') as HTMLFormElement | null;
  const val = (n: string) => (form()?.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '';
  return <span ref={at} style={{ display: 'contents' }}><Sheet title="Kể cho AI viết giúp" trigger="Nói vài câu, AI viết giúp">
    <p>Món này làm thế nào, có gì khác, ai làm? AI chỉ dùng những gì bạn kể.</p>
    <Form action={(fd) => { fd.set('name', val('name')); fd.set('craft', val('craft')); return draftText(fd); }} hidden={{ w }} onDone={(r) => { for (const [k, v] of Object.entries(r.data ?? {})) { const el = form()?.elements.namedItem(k) as HTMLInputElement | null; if (el && v) el.value = v; } setDone(true); }}>
      <Field label="Lời kể" name="notes" area rows={6} voice placeholder="Bấm micro để nói, hoặc gõ" /><Submit busy="Đang viết…">Viết giúp tôi</Submit>{done && <p className="msg ok">Đã điền vào mô tả ngắn, câu chuyện và phần tiếng Anh. Đóng cửa sổ này rồi đọc lại, sửa cho đúng trước khi đăng.</p>}</Form></Sheet></span>;
}
