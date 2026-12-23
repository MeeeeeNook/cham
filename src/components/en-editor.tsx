'use client';
import { reviewProduct } from '@/actions/admin';
import { Form, Submit } from './client';
import { Flag } from './site-nav';
export type EnRow = { k: string; label: string; vi: string; en: string };
/** Hai thứ tiếng cạnh nhau, chỉ đọc. Người bán tự viết, quản trị chỉ duyệt hoặc trả lại. */
export function TwoLang({ rows }: { rows: EnRow[] }) {
  return <div className="twol">{rows.filter((r) => r.vi || r.en).map((r) => <div key={r.k}><b>{r.label}</b><p><Flag l="vi" /><span className="pre">{r.vi || 'Chưa có'}</span></p><p className={r.vi && !r.en ? 'miss' : undefined}><Flag l="en" /><span className="pre" lang="en">{r.en || (r.vi ? 'Thiếu tiếng Anh' : '')}</span></p></div>)}</div>;
}
export function Publish({ id, seen }: { id: string; seen: string }) { return <Form action={reviewProduct} hidden={{ id, seen, go: 'publish' }}><Submit className="btn">Duyệt và đăng</Submit></Form>; }
