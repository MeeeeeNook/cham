'use client';
import Link from 'next/link';
import { useRef, useState, useTransition } from 'react';
import { leavePreview } from '@/actions/account';
import { draftText, identify, teach } from '@/actions/ai';
import { ActButton, Field, Form, Sheet, shrink, Submit } from './client';
import { Icon } from './icon';
import { useF } from './lang';

const dataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = r.onabort = () => no(new Error('Could not read photo')); r.readAsDataURL(b); });
type More = { href: string; name: string; nameEn: string; shop: string; image: string; close: boolean };
type Guess = { name: string; craft: string; clues: string; sure: string; image: string };
export function Identify({ canTeach, isPreview }: { canTeach: boolean; isPreview: boolean }) {
  const { t, c, craftName, en } = useF();
  const [src, setSrc] = useState(''), [err, setErr] = useState(''), [d, setD] = useState<{ list: Guess[]; ask: string; more: More[] } | null>(null), [at, setAt] = useState<number | null>(null), [thanks, setThanks] = useState('');
  const [busy, start] = useTransition(), [saving, save] = useTransition(), [keep, setKeep] = useState(false);
  const savingLock = useRef(false), pickingLock = useRef(false);
  const signIn = '/dang-nhap?tiep=%2Fnhan-dien';
  const sure = (s: string) => ({ cao: t('khá chắc', 'fairly sure'), vừa: t('có thể', 'possible'), thấp: t('ít chắc', 'less likely') } as Record<string, string>)[s] ?? s;
  function pick(f?: File) {
    if (!f || savingLock.current || pickingLock.current || isPreview) return;
    pickingLock.current = true;
    setErr(''); setD(null); setAt(null); setThanks(''); setKeep(false);
    start(async () => {
      try {
        const url = await dataUrl(await shrink(f, 900));
        setSrc(url);
        const fd = new FormData(); fd.set('image', url); fd.set('lang', en ? 'en' : 'vi');
        const r = await identify(fd);
        if (r.error) return setErr(r.error);
        const list = JSON.parse(r.data!.guesses) as Guess[];
        setD({ list, ask: r.data!.ask, more: JSON.parse(r.data!.more ?? '[]') }); if (list.length === 1) setAt(0);
      } catch { setErr(t('Chưa nhận diện được ảnh. Kiểm tra mạng hoặc chọn ảnh khác rồi thử lại.', 'The photo could not be identified. Check your connection or try another photo.')); }
      finally { pickingLock.current = false; }
    });
  }
  const send = () => {
    if (!canTeach || !d || at === null || savingLock.current || pickingLock.current) return;
    const selected = d.list[at], remember = keep, fd = new FormData();
    if (remember) fd.set('photo', src);
    fd.set('chosen', selected.name); fd.set('craft', selected.craft); fd.set('guesses', JSON.stringify(d.list.map(x => x.name)));
    savingLock.current = true; setErr('');
    save(async () => {
      try {
        const r = await teach(fd);
        if (r.error) { setErr(r.error); return; }
        if (r.data?.photoSaved !== (remember ? '1' : '0')) throw new Error('Unexpected feedback receipt');
        setThanks(r.ok ?? '');
      } catch {
        setErr(t('Chưa xác nhận được việc lưu góp ý. Kiểm tra kết nối; bạn có thể thử lại hoặc bỏ chọn giữ ảnh.', 'Could not confirm that feedback was saved. Check your connection; you can retry or uncheck photo retention.'));
      } finally { savingLock.current = false; }
    });
  };
  const g = at === null ? null : d?.list[at];
  if (isPreview) return <div className="stack"><p className="msg info">{t('Chế độ xem thử không gửi ảnh để nhận diện và không lưu góp ý. Đăng nhập tài khoản của bạn để sử dụng.', 'Preview mode cannot send photos for recognition or save feedback. Sign in with your own account to use it.')}</p><ActButton action={leavePreview} hidden={{to:signIn}} className="btn">{t('Thoát xem thử và đăng nhập', 'Leave preview and sign in')}</ActButton></div>;
  return <div className="stack">
    <p className="small muted">{t('Ảnh bạn chọn được thu nhỏ và gửi tới dịch vụ AI để nhận diện. AI có thể sai và không xác định hàng thật hay giả. CHẠM chỉ lưu ảnh vào hồ sơ góp ý nếu bạn đăng nhập và chủ động chọn giữ ảnh. Tránh chọn ảnh chứa người hoặc thông tin riêng.', 'Your selected photo is resized and sent to an AI service for recognition. The AI can be wrong and cannot authenticate objects. CHẠM stores the photo in feedback only if you sign in and explicitly choose retention. Avoid photos containing people or private information.')}</p>
    {src ? <img src={src} alt={t('Ảnh bạn vừa chọn', 'Your photo')} style={{ borderRadius: 16, width: '100%', maxHeight: 420, objectFit: 'cover' }} /> : <p>{t('Chụp rõ một món đồ, đủ sáng, nền đơn giản. Món chưa có hộ chiếu cũng thử được.', 'Photograph one piece, in good light, on a plain background. It works for pieces without a passport too.')}</p>}
    <label className="btn recognition-picker" style={busy || saving ? { opacity: .55 } : undefined}><Icon n="camera" />{busy ? t('Đang xem ảnh…', 'Looking…') : src ? t('Chụp món khác', 'Try another') : t('Chụp hoặc chọn ảnh', 'Take or choose a photo')}<input className="sr" type="file" accept="image/*" disabled={busy || saving} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
    <div aria-live="polite" className="stack">{err && <p className="msg err">{err}</p>}
      {d && d.list.length > 1 && <><h2>{t('Giống món nào nhất?', 'Which is closest?')}</h2><div className="list">{d.list.map((x, i) => <button key={i} type="button" className="pickrow" aria-pressed={at === i} disabled={saving} onClick={() => { if (savingLock.current) return; setAt(i); setThanks(''); setKeep(false); setErr(''); }}>{x.image ? <img src={`/anh/${x.image}`} alt="" /> : <span className="ph"><Icon n="camera" /></span>}<span className="grow"><b className="b">{x.name}</b><span className="small muted" style={{ display: 'block' }}>{craftName(x.craft)}, {sure(x.sure)}</span></span>{at === i && <Icon n="check" />}</button>)}</div></>}
      {d && g && <div className="card stack"><div><h2>{g.name}</h2><p className="muted">{craftName(g.craft)}, {sure(g.sure)}</p></div><p>{g.clues}</p><div className="msg info"><b>{t('Nên hỏi người bán', 'Ask the seller')}</b>{d.ask}</div><Link className="btn alt" href={`/san-pham?nghe=${g.craft}`}>{t(`Xem đồ ${craftName(g.craft).toLowerCase()} trên CHẠM`, `See ${craftName(g.craft).toLowerCase()} on CHẠM`)}</Link>
        {!canTeach ? <div className="stack s"><p className="small muted">{t('Bạn có thể xem gợi ý mà không cần tài khoản. Đăng nhập để gửi góp ý. Ảnh và gợi ý hiện tại không chuyển qua đăng nhập; bạn sẽ chọn ảnh lại.', 'You can read suggestions without an account. Sign in to send feedback. Your current photo and suggestions will not carry over; select the photo again after signing in.')}</p><Link className="btn quiet" href={signIn}>{t('Đăng nhập để góp ý', 'Sign in to give feedback')}</Link></div> : thanks ? <p className="msg ok" role="status">{thanks}</p> : <><label className="opt"><input type="checkbox" checked={keep} disabled={saving} onChange={e => setKeep(e.target.checked)} /><span>{t('Cho CHẠM giữ ảnh riêng tư này cùng góp ý (không công khai; tài khoản bạn và quản trị viên CHẠM có thể xem). Không chọn thì chỉ lưu lựa chọn của bạn, không kèm ảnh.', 'Let CHẠM retain this private photo with the feedback (not published; accessible to your account and CHẠM administrators). Leave unchecked to save only your selection, without a photo.')}</span></label><button type="button" className="btn quiet" disabled={saving} onClick={send}>{saving ? t('Đang lưu…', 'Saving…') : t('Đúng món này rồi', 'Yes, this is it')}</button></>}</div>}
      {d && d.more.length > 0 && <section className="stack"><h2>{d.more.some((x) => x.close) ? t('Trông giống món này trên CHẠM', 'Looks like these pieces on CHẠM') : t('Món cùng nghề trên CHẠM', 'Same craft on CHẠM')}</h2><div className="pgrid">{d.more.map((x) => <Link key={x.href} className="pc" href={x.href}><span className="im">{x.image && <img src={`/anh/${x.image}`} alt="" />}</span><h3>{c(x.name, x.nameEn)}</h3><span className="m">{x.shop}</span></Link>)}</div></section>}</div>
    </div>;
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
