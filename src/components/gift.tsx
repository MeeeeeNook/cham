'use client';
import { useEffect, useState } from 'react';
import { makeTransfer, proofCode } from '@/actions/buyer';
import { invite } from '@/actions/workshop';
import { pairWriter, resetLink, tapTest } from '@/actions/admin';
import type { Result } from '@/lib/act';
import { useF } from './lang';
import { Copy, Field, Form, Share, Sheet, Submit } from './client';

/** Biểu mẫu trả về một đường dẫn để gửi cho người khác. */
function LinkForm({ action, hidden, button, note, title, children, open }: { action: (fd: FormData) => Promise<Result>; hidden: Record<string, string>; button: string; note: string; title: string; children?: React.ReactNode; open?: string }) {
  const { t } = useF();
  const [path, setPath] = useState('');
  if (path) { const url = new URL(path, location.origin).href; return <div className="stack"><p className="msg ok">{note}</p><p className="hash card" style={{ background: 'var(--wash)' }}>{url}</p>{open ? <a className="btn" href={path}>{open}</a> : <div className="btns"><Copy text={url} className="btn alt">{t('Chép', 'Copy')}</Copy><Share title={title} path={path} className="btn">{t('Gửi', 'Send')}</Share></div>}</div>; }
  return <Form action={action} hidden={hidden} onDone={(r) => r.data?.path && setPath(r.data.path)}>{children}<Submit busy={t('Đang tạo…', 'Creating…')}>{button}</Submit></Form>;
}
export function GiftSheet({ id, name }: { id: string; name: string }) {
  const { t } = useF();
  return <Sheet title={t('Sang tên cho người khác', 'Transfer ownership')} trigger={t('Sang tên: tặng, bán lại', 'Transfer: give or resell')} className="btn alt full"><p>{t(`Tạo một đường dẫn và gửi cho người nhận. Họ bấm đồng ý thì ${name} sang tên họ, và hành trình món đồ ghi thêm một đời chủ.`, `Create a link and send it. When they accept, ${name} moves to their name and its history gains one more owner.`)}</p><LinkForm action={makeTransfer} hidden={{ id }} button={t('Tạo đường dẫn sang tên', 'Create transfer link')} title={name} note={t('Đường dẫn dùng một lần, có giá trị 7 ngày. Chưa ai nhận thì bạn hủy được ở Tủ đồ. Bán lại: gặp nhau thì để người mua bấm nhận trước mặt bạn rồi trả tiền; bán từ xa thì nhận cọc trước, họ nhận xong trả nốt.', 'The link works once and lasts 7 days. Until someone accepts it, you can cancel it in your collection. Selling: if you meet, let the buyer accept in front of you and then pay. If you sell at a distance, take a deposit first and the rest once they have accepted.')}>
    <div className="two"><label className="opt"><input type="radio" name="kind" value="gift" defaultChecked /><span>{t('Tặng, để lại', 'Gift or inheritance')}</span></label><label className="opt"><input type="radio" name="kind" value="sale" /><span>{t('Bán lại', 'Resale')}</span></label></div><Field label={t('Lời nhắn', 'Message')} name="message" area optional rows={3} maxLength={300} /></LinkForm></Sheet>;
}
/** Mã cho người mua lại quét: chứng minh người cầm máy đang đứng tên món đồ. Tạo lúc mở, hết 10 phút thì tạo lại. */
export function ProofSheet({ id }: { id: string }) {
  const { t } = useF();
  return <Sheet title={t('Mã xác nhận chủ', 'Proof of ownership')} trigger={t('Mã xác nhận chủ, cho người mua quét', 'Proof of ownership, for a buyer to scan')} className="btn full"><Proof id={id} /></Sheet>;
}
function Proof({ id }: { id: string }) {
  const { t } = useF(), [d, setD] = useState<{ url: string; svg: string } | null>(null), [err, setErr] = useState(''), [left, setLeft] = useState(600), [n, again] = useState(0);
  useEffect(() => {
    let on = true, end = 0; setErr(''); setD(null);
    const fd = new FormData(); fd.set('id', id);
    proofCode(fd).then((r) => { if (!on) return; if (r.error) return setErr(r.error); end = Date.now() + 600e3; setLeft(600); setD({ url: r.data!.url, svg: r.data!.svg }); }).catch(() => on && setErr(t('Chưa tạo được mã. Kiểm tra mạng rồi thử lại.', 'The code could not be created. Check your connection and try again.')));
    const k = setInterval(() => end && setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 1000);
    return () => { on = false; clearInterval(k); };
  }, [id, n]); // eslint-disable-line
  if (err) return <><p className="msg err">{err}</p><button type="button" className="btn alt" onClick={() => again(n + 1)}>{t('Thử lại', 'Try again')}</button></>;
  if (!d) return <p className="muted">{t('Đang tạo mã…', 'Creating the code…')}</p>;
  if (!left) return <><p className="msg warn">{t('Mã này đã hết hiệu lực.', 'This code has expired.')}</p><button type="button" className="btn" onClick={() => again(n + 1)}>{t('Tạo mã mới', 'Create a new code')}</button></>;
  return <><p>{t('Đưa màn hình này cho người muốn mua lại. Họ quét là thấy bạn đang đứng tên món đồ.', 'Show this screen to the person buying from you. They scan it and see the piece is in your name.')}</p><div className="card" style={{ justifySelf: 'center', width: 260 }} dangerouslySetInnerHTML={{ __html: d.svg }} /><p className="num" style={{ textAlign: 'center' }} role="timer">{t('Còn hiệu lực ', 'Valid for ')}<b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b></p><div className="btns"><Copy text={d.url} className="btn alt">{t('Chép đường dẫn', 'Copy link')}</Copy></div></>;
}
export function InviteSheet({ w, name }: { w: string; name: string }) {
  const { t } = useF();
  return <Sheet title={t('Mời người hỗ trợ', 'Invite a helper')} trigger={t('Mời thành viên', 'Invite a member')} className="btn"><p>{t('Người được mời nhập sản phẩm, viết bài, cấp hộ chiếu và trả lời khách được. Họ không đổi được hồ sơ xưởng, gói hay thu hồi hộ chiếu.', 'They can add products, write posts, issue passports and answer customers. They cannot change the workshop profile or plan, or recall passports.')}</p><LinkForm action={invite} hidden={{ w }} button={t('Tạo lời mời', 'Create invitation')} title={t(`Tham gia ${name}`, `Join ${name}`)} note={t('Lời mời dùng một lần, có giá trị 3 ngày.', 'It works once and lasts 3 days.')} /></Sheet>;
}
export const ResetSheet = ({ id, name }: { id: string; name: string }) => <Sheet title="Đặt lại mật khẩu" trigger="Tạo link đặt lại mật khẩu"><p>Gọi cho {name} để xác minh trước. Ai có đường dẫn này đều đổi được mật khẩu.</p><LinkForm action={resetLink} hidden={{ id }} button="Đã xác minh, tạo đường dẫn" title="Đặt lại mật khẩu CHẠM" note="Đường dẫn dùng một lần, có giá trị 24 giờ." /></Sheet>;
export const TapButton = ({ id }: { id: string }) => <Sheet title="Chạm thử" trigger="Chạm thử" className="btn alt sm"><p>Tạo một lần chạm giống hệt chip thật. Mở lại đường dẫn lần hai sẽ bị từ chối.</p><LinkForm action={tapTest} hidden={{ id }} button="Tạo lần chạm" title="Chạm thử" note="Đã tạo." open="Mở như vừa chạm" /></Sheet>;

export function PairSheet() {
  const [code, set] = useState('');
  return <Sheet title="Ghép máy Android" trigger="Lấy mã ghép máy" className="btn full">{code
    ? <div className="stack"><p>Mở app CHẠM Ghi chip trên máy Android rồi nhập mã này.</p><p className="num" style={{ fontSize: 38, fontWeight: 800, letterSpacing: '.06em', textAlign: 'center', padding: '14px 0' }}>{code}</p><p className="small muted">Mã dùng một lần, hết hạn sau 10 phút. Máy đã ghép ghi được chip trong 24 giờ rồi tự ngắt.</p></div>
    : <Form action={pairWriter} onDone={(r) => r.data?.code && set(r.data.code)}><p>Máy ghép chỉ ghi được chip, không vào được trang quản trị. Mượn máy người khác cũng không phải gõ mật khẩu.</p><Submit busy="Đang tạo…">Tạo mã</Submit></Form>}</Sheet>;
}
