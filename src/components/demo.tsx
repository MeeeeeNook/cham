'use client';
import { useState } from 'react';
import { demo } from '@/actions/admin';
import { Copy, Form, Sheet, Submit } from './client';
export function Demo({ has }: { has: boolean }) {
  const [pw, setPw] = useState('');
  return <div className="stack">{pw && <div className="msg ok"><b>Ghi lại, mật khẩu chỉ hiện một lần</b><p>Chủ xưởng: coso@cham.test</p><p>Khách: khach@cham.test</p><p className="between">Mật khẩu chung: {pw}<Copy text={pw} /></p></div>}
    {!has && !pw ? <Form action={demo} hidden={{ to: 'seed' }} onDone={(r) => setPw(r.data?.password ?? '')}><Submit busy="Đang tạo…">Tạo dữ liệu minh họa</Submit></Form> : <Sheet title="Xóa dữ liệu minh họa?" trigger="Xóa dữ liệu minh họa" className="btn bad full"><p>Năm xưởng minh họa, 22 món, hộ chiếu, bài viết và ba tài khoản kèm theo sẽ bị xóa. Dữ liệu người dùng tự nhập giữ nguyên. Dòng ghi chú ở chân trang cũng tự mất.</p><Form action={demo} hidden={{ to: 'wipe' }} onDone={() => setPw('')}><Submit className="btn bad full">Xóa</Submit></Form></Sheet>}</div>;
}
