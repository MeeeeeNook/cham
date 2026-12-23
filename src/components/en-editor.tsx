'use client';
import { useState, useTransition } from 'react';
import { reviewProduct } from '@/actions/admin';
import { translate } from '@/actions/ai';
import { Form, Submit } from './client';

export type EnRow = { k: string; name: string; label: string; vi: string; en: string; long?: boolean };
/** Bản Việt ở trên, ô tiếng Anh ở dưới. Ô nào trống thì AI hoặc Google Dịch điền giúp, người duyệt đọc lại. */
export function EnFields({ rows }: { rows: EnRow[] }) {
  const [v, setV] = useState(() => Object.fromEntries(rows.map((r) => [r.k, r.en])));
  const [busy, start] = useTransition(), [msg, setMsg] = useState('');
  const empty = rows.filter((r) => r.vi && !v[r.k]?.trim());
  return <div className="stack l">
    <div className="stack s"><button type="button" className="btn alt" disabled={busy || !empty.length} onClick={() => start(async () => {
      setMsg(''); const fd = new FormData(); fd.set('src', JSON.stringify(Object.fromEntries(empty.map((r) => [r.k, r.vi]))));
      const r = await translate(fd); if (r.error) setMsg(r.error); else setV((o) => ({ ...o, ...Object.fromEntries(Object.entries(r.data ?? {}).filter(([k]) => !o[k]?.trim())) }));
    })}>{busy ? 'Đang dịch…' : empty.length ? `AI dịch ${empty.length} ô còn trống` : 'Đã đủ bản tiếng Anh'}</button>{msg && <p className="msg err" role="alert">{msg}</p>}</div>
    {rows.map((r) => <div key={r.k} className="pair"><b>{r.label}</b><div className="vi">{r.vi || <span className="muted">Cơ sở không ghi</span>}</div>
      {r.vi && <>{r.long ? <textarea className="in" lang="en" name={r.name} aria-label={`${r.label}, tiếng Anh`} rows={Math.min(12, 3 + Math.ceil(r.vi.length / 60))} value={v[r.k]} onChange={(e) => setV({ ...v, [r.k]: e.target.value })} /> : <input className="in" lang="en" name={r.name} aria-label={`${r.label}, tiếng Anh`} value={v[r.k]} onChange={(e) => setV({ ...v, [r.k]: e.target.value })} />}
        <a className="link small" style={{ padding: '6px 0', justifySelf: 'start' }} target="_blank" rel="noreferrer" href={`https://translate.google.com/?sl=vi&tl=en&text=${encodeURIComponent(r.vi.slice(0, 3000))}`}>Mở Google Dịch cho ô này</a></>}
      {!r.vi && <input type="hidden" name={r.name} value="" />}</div>)}
  </div>;
}
export function ReviewForm({ id, seen, rows, pending }: { id: string; seen: string; rows: EnRow[]; pending: boolean }) {
  return <Form action={reviewProduct} hidden={{ id, seen }} className="stack l"><EnFields rows={rows} /><div className="btns"><Submit className="btn alt" name="go" value="save">Lưu bản dịch</Submit>{pending && <Submit className="btn" name="go" value="publish">Duyệt và đăng</Submit>}</div></Form>;
}
