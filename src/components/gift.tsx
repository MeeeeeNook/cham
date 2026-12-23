'use client';
import { useState } from 'react';
import { makeTransfer } from '@/actions/buyer';
import { invite } from '@/actions/workshop';
import { resetLink, tapTest } from '@/actions/admin';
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
  return <Sheet title={t('Tặng hoặc bán lại', 'Give or resell')} trigger={t('Chuyển cho người khác', 'Pass it on')}><p>{t(`Tạo một đường dẫn và gửi cho người nhận. Khi họ bấm nhận, ${name} sẽ sang tên họ.`, `Create a link and send it. When they accept, ${name} moves to their name.`)}</p><LinkForm action={makeTransfer} hidden={{ id }} button={t('Tạo đường dẫn', 'Create link')} title={name} note={t('Đường dẫn dùng một lần, có giá trị 7 ngày.', 'This link works once and lasts 7 days.')}><Field label={t('Lời nhắn', 'Message')} name="message" area optional rows={3} maxLength={300} /></LinkForm></Sheet>;
}
export const InviteSheet = ({ w, name }: { w: string; name: string }) => <Sheet title="Mời người hỗ trợ" trigger="Mời thành viên" className="btn full"><p>Người được mời có thể nhập sản phẩm, cấp hộ chiếu và xử lý đơn. Họ không đổi được tài khoản ngân hàng hay gói.</p><LinkForm action={invite} hidden={{ w }} button="Tạo lời mời" title={`Tham gia ${name}`} note="Lời mời dùng một lần, có giá trị 3 ngày." /></Sheet>;
export const ResetSheet = ({ id, name }: { id: string; name: string }) => <Sheet title="Đặt lại mật khẩu" trigger="Tạo link đặt lại mật khẩu"><p>Gọi cho {name} để xác minh trước. Ai có đường dẫn này đều đổi được mật khẩu.</p><LinkForm action={resetLink} hidden={{ id }} button="Đã xác minh, tạo đường dẫn" title="Đặt lại mật khẩu CHẠM" note="Đường dẫn dùng một lần, có giá trị 24 giờ." /></Sheet>;
export const TapButton = ({ id }: { id: string }) => <Sheet title="Chạm thử" trigger="Chạm thử" className="btn alt sm"><p>Tạo một lần chạm giống hệt chip thật. Mở lại đường dẫn lần hai sẽ bị từ chối.</p><LinkForm action={tapTest} hidden={{ id }} button="Tạo lần chạm" title="Chạm thử" note="Đã tạo." open="Mở như vừa chạm" /></Sheet>;
