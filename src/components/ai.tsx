'use client';
import Link from 'next/link';
import { useRef, useState, useTransition } from 'react';
import { draftText, identify, teach } from '@/actions/ai';

import { Field, Form, Sheet, shrink, Submit } from './client';
import { Icon } from './icon';
import { useF } from './lang';

const dataUrl = (b: Blob) => new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(b); });
type More = { href: string; name: string; nameEn: string; shop: string; image: string; close: boolean };
type Guess = { name: string; craft: string; clues: string; sure: string; image: string };
export function Identify() {
  const { t, c, craftName, en } = useF();
  const [src, setSrc] = useState(''), [err, setErr] = useState(''), [d, setD] = useState<{ list: Guess[]; ask: string; more: More[] } | null>(null), [at, setAt] = useState<number | null>(null), [thanks, setThanks] = useState('');
  const [busy, start] = useTransition(), [saving, save] = useTransition(), keep = useRef<HTMLInputElement>(null), blob = useRef<Blob | null>(null);
  const sure = (s: string) => ({ cao: t('khá chắc', 'fairly sure'), vừa: t('có thể', 'possible'), thấp: t('ít chắc', 'less likely') } as Record<string, string>)[s] ?? s;
  function pick(f?: File) {
    if (!f) return;
    setErr(''); setD(null); setAt(null); setThanks('');
    start(async () => {
      try {
        blob.current = await shrink(f, 900);
        const url = await dataUrl(blob.current);
        setSrc(url);
        const fd = new FormData(); fd.set('image', url); fd.set('lang', en ? 'en' : 'vi');
        const r = await identify(fd);
        if (r.error) return setErr(r.error);
        const list = JSON.parse(r.data!.guesses) as Guess[];
        setD({ list, ask: r.data!.ask, more: JSON.parse(r.data!.more ?? '[]') }); if (list.length === 1) setAt(0);
      } catch { setErr(t('Không gửi được ảnh. Kiểm tra mạng rồi thử lại.', 'The photo was not sent. Check your connection and try again.')); }
    });
  }
  const send = () => save(async () => {
    const g = d!.list[at!], fd = new FormData();
    if (keep.current?.checked && blob.current) { const r = await fetch('/api/anh', { method: 'POST', body: blob.current }).then((x) => x.json()).catch(() => null); if (r?.id) fd.set('image', r.id); }
    fd.set('chosen', g.name); fd.set('craft', g.craft); fd.set('guesses', JSON.stringify(d!.list.map((x) => x.name)));
    const r = await teach(fd); if (r.error) setErr(r.error); else setThanks(r.ok ?? '');
  });
  const g = at === null ? null : d?.list[at];
  return <div className="stack">
    {src ? <img src={src} alt={t('Ảnh bạn vừa chọn', 'Your photo')} style={{ borderRadius: 16, width: '100%', maxHeight: 420, objectFit: 'cover' }} /> : <p>{t('Chụp rõ một món đồ, đủ sáng, nền đơn giản. Món chưa có hộ chiếu cũng thử được.', 'Photograph one piece, in good light, on a plain background. It works for pieces without a passport too.')}</p>}
    <label className="btn" style={busy ? { opacity: .55 } : undefined}><Icon n="camera" />{busy ? t('Đang xem ảnh…', 'Looking…') : src ? t('Chụp món khác', 'Try another') : t('Chụp hoặc chọn ảnh', 'Take or choose a photo')}<input className="sr" type="file" accept="image/*" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
    <div aria-live="polite" className="stack">{err && <p className="msg err">{err}</p>}
      {d && d.list.length > 1 && <><h2>{t('Giống món nào nhất?', 'Which is closest?')}</h2><div className="list">{d.list.map((x, i) => <button key={i} type="button" className="pickrow" aria-pressed={at === i} onClick={() => { setAt(i); setThanks(''); }}>{x.image ? <img src={`/anh/${x.image}`} alt="" /> : <span className="ph"><Icon n="camera" /></span>}<span className="grow"><b className="b">{x.name}</b><span className="small muted" style={{ display: 'block' }}>{craftName(x.craft)}, {sure(x.sure)}</span></span>{at === i && <Icon n="check" />}</button>)}</div></>}
      {d && g && <div className="card stack"><div><h2>{g.name}</h2><p className="muted">{craftName(g.craft)}, {sure(g.sure)}</p></div><p>{g.clues}</p><div className="msg info"><b>{t('Nên hỏi người bán', 'Ask the seller')}</b>{d.ask}</div><Link className="btn alt" href={`/san-pham?nghe=${g.craft}`}>{t(`Xem đồ ${craftName(g.craft).toLowerCase()} trên CHẠM`, `See ${craftName(g.craft).toLowerCase()} on CHẠM`)}</Link>
        {thanks ? <p className="msg ok">{thanks}</p> : <><label className="opt"><input ref={keep} type="checkbox" /><span>{t('Cho CHẠM giữ ảnh này để máy học nhận đúng hơn', 'Let CHẠM keep this photo to improve recognition')}</span></label><button type="button" className="btn quiet" disabled={saving} onClick={send}>{t('Đúng món này rồi', 'Yes, this is it')}</button></>}</div>}
      {d && d.more.length > 0 && <section className="stack"><h2>{d.more.some((x) => x.close) ? t('Trông giống món này trên CHẠM', 'Looks like these pieces on CHẠM') : t('Món cùng nghề trên CHẠM', 'Same craft on CHẠM')}</h2><div className="pgrid">{d.more.map((x) => <Link key={x.href} className="pc" href={x.href}><span className="im">{x.image && <img src={`/anh/${x.image}`} alt="" />}</span><h3>{c(x.name, x.nameEn)}</h3><span className="m">{x.shop}</span></Link>)}</div></section>}</div>
    <p className="small muted">{t('AI chỉ gợi ý từ ảnh, có thể sai và không phân biệt được hàng thật hay nhái. Ảnh được gửi tới dịch vụ AI để xử lý. CHẠM chỉ giữ ảnh khi bạn cho phép.', 'The AI only guesses from the photo. It can be wrong and cannot tell genuine from fake. Your photo goes to an AI service; CHẠM keeps it only if you allow it.')}</p></div>;
}
/** Kể vài ý, AI viết thành hồ sơ rồi điền vào biểu mẫu đang mở. */
export function WriteHelp({ w }: { w: string }) {
  const { T } = useF();
  const at = useRef<HTMLSpanElement>(null);
  const [done, setDone] = useState(false);
  const form = () => at.current?.closest('.pform')?.querySelector('form') as HTMLFormElement | null;
  const val = (n: string) => (form()?.elements.namedItem(n) as HTMLInputElement | null)?.value ?? '';
  return <span ref={at} style={{ display: 'contents' }}><Sheet title={T("Kể cho AI viết giúp")} trigger={T("Nói vài câu, AI viết giúp")}>
    <p>{T("Món này làm thế nào, có gì khác, ai làm? AI chỉ dùng những gì bạn kể.")}</p>
    <Form action={(fd) => { fd.set('name', val('name')); fd.set('craft', val('craft')); return draftText(fd); }} hidden={{ w }} onDone={(r) => { for (const [k, v] of Object.entries(r.data ?? {})) { const el = form()?.elements.namedItem(k) as HTMLInputElement | null; if (el && v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } } setDone(true); }}>
      <Field label={T("Lời kể")} name="notes" area rows={6} voice placeholder={T("Bấm micro để nói, hoặc gõ")} /><Submit busy={T("Đang viết…")}>{T("Viết giúp tôi")}</Submit>{done && <p className="msg ok">{T("Đã điền vào mô tả ngắn, câu chuyện và phần tiếng Anh. Đóng cửa sổ này rồi đọc lại, sửa cho đúng trước khi đăng.")}</p>}</Form></Sheet></span>;
}
