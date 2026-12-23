'use client';
import { useEffect, useRef, useState } from 'react';
import type { UploadTask } from '@/lib/upload-queue';
import { uploadsFor } from './upload-state';
import { savePost } from '@/actions/community';
import { Field, Form, Images, photoError, Select, shrink, Submit } from './client';
import { FillEn } from './duo';
import { Icon } from './icon';
import { useF } from './lang';
import { Md } from './md';
import { Flag } from './site-nav';
import { isKind, KINDS } from '@/lib/posts';
type P = { id: string; kind: string; craft: string; villageId: string | null; coverId: string | null; title: string; titleEn: string; excerpt: string; excerptEn: string; body: string; bodyEn: string; tags: string[] };
/** Soạn bài: chữ thường, vài nút định dạng, chèn ảnh, xem trước. Bài của xưởng và của CHẠM cần đủ hai thứ tiếng. */
export function PostEditor({ p, w, as, villages, kinds, draftKey }: { p?: P; w?: string; as?: 'cham'; villages: Record<string, string>; kinds?: string[]; draftKey: string | undefined }) {
  const { t, crafts, en } = useF(), [tab, setTab] = useState<'vi' | 'en'>('vi'), [see, setSee] = useState<string | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const vi = useRef<HTMLTextAreaElement>(null), eng = useRef<HTMLTextAreaElement>(null), both = !!(w || as);
  const [failedPhoto, setFailedPhoto] = useState<{ file: File; language: 'vi' | 'en'; task: UploadTask; target: HTMLTextAreaElement; form: HTMLFormElement }>(), activePhoto = useRef<UploadTask | null>(null), runningPhoto = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; activePhoto.current?.discard(); activePhoto.current = null; }; }, []);
  const box = () => (tab === 'vi' ? vi : eng).current!;
  function put(pre: string, post = '', ph = '') { const b = box(), a = b.selectionStart, z = b.selectionEnd, x = b.value.slice(a, z) || ph; b.setRangeText(pre + x + post, a, z, 'end'); b.focus(); b.setSelectionRange(a + pre.length, a + pre.length + x.length); }
  function line(pre: string, ph: string) { const b = box(), a = b.selectionStart, start = b.value.lastIndexOf('\n', a - 1) + 1, gap = start > 0 && b.value.slice(Math.max(0, start - 2), start) !== '\n\n' && !pre.startsWith('-') && !pre.startsWith('1') ? '\n' : ''; const has = b.value.slice(start, b.value.indexOf('\n', start) < 0 ? undefined : b.value.indexOf('\n', start)); b.setRangeText(gap + pre + (has ? '' : ph), start, start, 'end'); b.focus(); }
  async function photo(file: File | undefined, language: 'vi' | 'en', form: HTMLFormElement | null, retry?: UploadTask) {
    if (!file || runningPhoto.current || (!retry && failedPhoto)) return;
    const target = retry ? failedPhoto?.target : (language === 'vi' ? vi : eng).current;
    const owner = retry ? failedPhoto?.form : form;
    if (!target || !owner || !target.isConnected || target.form !== owner) {
      retry?.discard(); if (retry) { activePhoto.current = null; setFailedPhoto(undefined); setErr(''); } return;
    }
    const task = retry ?? uploadsFor(owner)?.begin();
    if (!task || (retry && !retry.retry())) return;
    activePhoto.current = task; runningPhoto.current = true; setBusy(true); setErr('');
    try {
      const r = await fetch('/api/anh', { method: 'POST', body: await shrink(file, 1600), headers: { 'Content-Type': 'image/jpeg' } }), j = await r.json();
      if (!r.ok) throw new Error(j.error);
      if (typeof j.id !== 'string' || !j.id) throw new Error('upload');
      // Never insert a response into a new form/identity after navigation or remount.
      if (!mounted.current || !target.isConnected || target.form !== owner) { task.discard(); if (mounted.current) { setFailedPhoto(undefined); activePhoto.current = null; } return; }
      const b = target;
      b.setRangeText(`\n\n![${t('Chú thích ảnh', 'Caption')}](${j.id})\n\n`, b.selectionEnd, b.selectionEnd, 'end');
      b.dispatchEvent(new Event('input', { bubbles: true }));
      if (b.offsetParent) b.focus();
      setFailedPhoto(undefined); activePhoto.current = null; task.succeed();
    } catch (e) {
      if (mounted.current && target.isConnected && target.form === owner) { setErr(photoError(e, t)); setFailedPhoto({ file, language, task, target, form: owner }); task.fail(); }
      else { task.discard(); if (mounted.current) { setFailedPhoto(undefined); activePhoto.current = null; } }
    } finally { runningPhoto.current = false; if (mounted.current) setBusy(false); }
  }
  function discardPhoto() {
    if (!failedPhoto || runningPhoto.current) return;
    failedPhoto.task.discard(); activePhoto.current = null; setFailedPhoto(undefined); setErr('');
  }
  const ks = Object.entries(KINDS).filter(([k]) => !kinds || kinds.includes(k));
  return <Form action={savePost} hidden={{ ...(p ? { id: p.id } : {}), ...(w ? { w } : {}), ...(as ? { as } : {}) }} className="ed" key={draftKey ?? 'preview'} keep={draftKey}>
    <div className="ss"><h2>{t('Bài này là gì?', 'What kind of post?')}</h2><div className="duo"><Select label={t('Loại bài', 'Type')} name="kind" options={Object.fromEntries(ks.map(([k, v]) => [k, v[en ? 1 : 0]]))} defaultValue={p && isKind(p.kind) ? p.kind : ks[0][0]} /><Select label={t('Nghề', 'Craft')} name="craft" options={crafts} empty={t('Không gắn nghề nào', 'No specific craft')} defaultValue={p?.craft ?? ''} /><Select label={t('Làng nghề', 'Village')} name="village" options={villages} empty={t('Không gắn làng nào', 'No specific village')} defaultValue={p?.villageId ?? ''} /><Field label={t('Từ khóa, cách nhau bằng dấu phẩy', 'Tags, separated by commas')} name="tags" optional defaultValue={p?.tags.join(', ')} placeholder={t('men lam, quà tặng', 'blue and white, gifts')} /></div><Images name="cover" max={1} label={t('Ảnh bìa', 'Cover photo')} initial={p?.coverId ? [p.coverId] : []} /></div>
    <div className="ss"><div className="row wrap"><div className="segx" role="tablist"><button type="button" role="tab" aria-selected={tab === 'vi'} onClick={() => { setTab('vi'); setSee(null); }}><Flag l="vi" />Tiếng Việt</button><button type="button" role="tab" aria-selected={tab === 'en'} onClick={() => { setTab('en'); setSee(null); }}><Flag l="en" />English</button></div><span className="small muted">{both ? t('Cần đủ cả hai thứ tiếng trước khi gửi.', 'Both languages are needed before you submit.') : t('Viết một thứ tiếng cũng được, có cả hai thì nhiều người đọc được hơn.', 'One language is enough. With both, more people can read it.')}</span></div>
      {(['vi', 'en'] as const).map((l) => <div key={l} hidden={tab !== l} className="stack"><Field label={t('Tiêu đề', 'Title')} name={l === 'vi' ? 'title' : 'titleEn'} lang={l} defaultValue={l === 'vi' ? p?.title : p?.titleEn} maxLength={l === 'vi' ? 140 : 160} {...{ [l === 'vi' ? 'data-tr' : 'data-tren']: 'title' }} /><Field label={t('Tóm tắt một hai câu', 'Summary, one or two sentences')} name={l === 'vi' ? 'excerpt' : 'excerptEn'} lang={l} area rows={2} defaultValue={l === 'vi' ? p?.excerpt : p?.excerptEn} maxLength={300} {...{ [l === 'vi' ? 'data-tr' : 'data-tren']: 'excerpt' }} />
        <div className="field"><label className="legend" htmlFor={`b-${l}`}>{t('Nội dung', 'Content')}</label><div className="edt"><button type="button" onClick={() => line('## ', t('Tên mục', 'Section title'))}>{t('Mục', 'Heading')}</button><button type="button" onClick={() => put('**', '**', t('chữ đậm', 'bold'))}><b>{t('Đậm', 'Bold')}</b></button><button type="button" onClick={() => line('- ', '')}>{t('Gạch đầu dòng', 'Bullets')}</button><button type="button" onClick={() => line('1. ', '')}>{t('Đánh số', 'Numbers')}</button><button type="button" onClick={() => line('> ', t('Câu trích', 'Quote'))}>{t('Trích', 'Quote')}</button><button type="button" onClick={() => put('[', '](https://)', t('chữ', 'text'))}>{t('Liên kết', 'Link')}</button><label style={busy ? { opacity: .5 } : undefined}><Icon n="camera" s={17} />{busy ? t('Đang tải…', 'Uploading…') : t('Chèn ảnh', 'Photo')}<input type="file" accept="image/*" className="sr" disabled={busy || !!failedPhoto} onChange={(e) => { void photo(e.currentTarget.files?.[0], l, e.currentTarget.form); e.currentTarget.value = ''; }} /></label><span className="grow" /><button type="button" aria-pressed={see !== null} onClick={() => setSee(see === null ? box().value : null)}>{see === null ? t('Xem trước', 'Preview') : t('Viết tiếp', 'Keep writing')}</button></div>
          <textarea ref={l === 'vi' ? vi : eng} id={`b-${l}`} className="in" lang={l} name={l === 'vi' ? 'body' : 'bodyEn'} {...{ [l === 'vi' ? 'data-tr' : 'data-tren']: 'body' }} defaultValue={l === 'vi' ? p?.body : p?.bodyEn} hidden={see !== null} maxLength={l === 'vi' ? 20000 : 24000} placeholder={l === 'vi' ? 'Viết như đang kể. Cách một dòng trống để sang đoạn mới.' : 'Write as if you are telling someone. Leave a blank line between paragraphs.'} />{see !== null && tab === l && <div className="card">{see.trim() ? <Md text={see} /> : <p className="muted">{t('Chưa có gì để xem.', 'Nothing to preview yet.')}</p>}</div>}</div></div>)}
      {err && <div className="msg err stack" role="status"><p>{err}</p>{failedPhoto && <div className="acts"><button type="button" className="btn sm alt" disabled={busy} onClick={() => void photo(failedPhoto.file, failedPhoto.language, null, failedPhoto.task)}>{t('Thử lại ảnh này', 'Retry this photo')}</button><button type="button" className="btn sm" disabled={busy} onClick={discardPhoto}>{t('Bỏ ảnh lỗi', 'Discard failed photo')}</button></div>}</div>}<FillEn /></div>
    <div className="acts"><Submit className="btn alt" name="go" value="draft">{t('Lưu nháp', 'Save draft')}</Submit><Submit className="btn" name="go" value="send">{as ? t('Đăng bài', 'Publish') : t('Gửi duyệt', 'Submit for review')}</Submit></div>
    {!as && <p className="small muted">{t('CHẠM đọc qua trước khi đăng, thường trong một ngày.', 'CHẠM reads every post before it goes live, usually within a day.')}</p>}</Form>;
}
