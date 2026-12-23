'use client';
import { useState } from 'react';
import { demo } from '@/actions/admin';
import type { DemoPreview } from '@/lib/demo-cleanup';
import { Copy, Form, Sheet, Submit } from './client';
const labels:Record<string,string>={
 accounts:'Tài khoản thử',shops:'Xưởng minh họa',products:'Sản phẩm',passports:'Hộ chiếu',posts:'Bài viết minh họa',collections:'Bộ sưu tập thử',
 inquiries:'Hỏi đáp / đặt lịch',orders:'Đơn thử',images:'Ảnh không dùng ở dữ liệu giữ lại',imagesRetained:'Ảnh dùng chung được giữ',editorialRetained:'Bài biên tập được giữ',editorialAccountsRetained:'Tài khoản biên tập khóa được giữ',
 comments:'Bình luận thử',reactions:'Lượt tương tác',follows:'Theo dõi',favorites:'Món đã lưu',collectionItems:'Mục trong bộ sưu tập',claimRequests:'Yêu cầu nhận',transfers:'Lời sang tên',reports:'Báo cáo thử',recognitions:'Nhận diện thử',members:'Thành viên',artisans:'Nghệ nhân',batches:'Lô hộ chiếu',scans:'Lượt quét',passportEvents:'Nhật ký hộ chiếu',virtualTags:'Tem ảo',subscriptions:'Gói thử',sessions:'Phiên thử',resets:'Yêu cầu đặt lại mật khẩu',notifications:'Thông báo thử',invites:'Lời mời thử',reviews:'Đánh giá thử',cartItems:'Mục giỏ hàng thử',orderItems:'Dòng đơn thử',productImages:'Liên kết ảnh sản phẩm',
};
const blockers:Record<string,string>={admin:'Tài khoản quản trị',workshopOwner:'Chủ xưởng thật hoặc chưa xác minh',workshopMember:'Thành viên của xưởng thật hoặc hỗn hợp',villageManager:'Quyền quản lý làng',invite:'Lời mời đã dùng',productArtisanMismatch:'Nghệ nhân mẫu được gắn vào sản phẩm thật',passportMismatch:'Hộ chiếu liên kết giữa xưởng thật và mẫu',batchMismatch:'Lô liên kết giữa xưởng thật và mẫu',scanMismatch:'Lượt quét liên kết giữa xưởng thật và mẫu',claimMismatch:'Yêu cầu nhận liên kết giữa xưởng thật và mẫu',orderItemMismatch:'Sản phẩm trong đơn thật và mẫu',passportOrderMismatch:'Hộ chiếu gắn đơn thật và mẫu',reviewMismatch:'Đánh giá gắn đơn thật và mẫu',inquiryProductMismatch:'Hỏi đáp liên kết sản phẩm thật và mẫu',passportOwner:'Chủ sở hữu hộ chiếu',passportHistory:'Lịch sử nhận / sang tên',claim:'Yêu cầu nhận',transfer:'Lời sang tên',post:'Bài viết có tác giả hoặc xưởng thật',comment:'Bình luận người dùng thật',reaction:'Tương tác người dùng thật',follow:'Theo dõi người dùng thật',favorite:'Món đã lưu của người dùng thật',collectionItem:'Mục trong bộ sưu tập thật',cart:'Giỏ hàng thật',order:'Đơn hàng hỗn hợp',review:'Đánh giá hỗn hợp',payment:'Giao dịch thanh toán',physicalTag:'Chip thật',batchActor:'Lô hộ chiếu thật do tài khoản thử cấp',tagMismatch:'Tem liên kết giữa xưởng thật và mẫu',inquiry:'Hỏi đáp / yêu cầu chưa rõ nguồn gốc',guestMail:'Email phản hồi khách',report:'Báo cáo có liên kết thật'};
export function Demo({ preview }: { preview: DemoPreview }) {
 const [pw,setPw]=useState('');
 const blocked=Object.keys(preview.blockers).length>0;
 return <div className="stack">{pw && <div className="msg ok"><b>Ghi lại, mật khẩu chỉ hiện một lần</b><p>Chủ xưởng: coso@cham.test</p><p>Khách: khach@cham.test</p><p className="between">Mật khẩu chung: {pw}<Copy text={pw}/></p></div>}
 {!preview.has && !pw ? <Form action={demo} hidden={{to:'seed'}} onDone={r=>setPw(r.data?.password??'')}><Submit busy="Đang tạo…">Tạo dữ liệu minh họa</Submit></Form> :
 <Sheet title="Xóa dữ liệu minh họa?" trigger="Xóa dữ liệu minh họa" className="btn bad full">
 <p>Đây là bản xem trước, chưa xóa gì. Đối chiếu số lượng và tên các mục. Xóa là không thể hoàn tác trong giao diện.</p>
 <div className="stack s">{Object.entries(preview.counts).map(([k,n])=><div className="between" key={k}><span>{labels[k]??k}</span><b>{n}</b></div>)}</div>
 {!blocked&&<details><summary>Danh sách mục dự kiến xóa ({preview.targets.length})</summary><ul>{preview.targets.map((r,i)=><li key={i}>{labels[r.kind]??r.kind}: {r.label}</li>)}</ul></details>}
 {blocked?<div className="msg warn" role="alert"><b>Chặn xóa: có liên kết với dữ liệu thật hoặc chưa rõ nguồn gốc.</b><ul>{Object.entries(preview.blockers).map(([k,n])=><li key={k}>{blockers[k]??k}: {n}</li>)}</ul><p>Không tự xóa hoặc chuyển chủ những bản ghi này. Hãy xem xét thủ công.</p></div>:<Form action={demo} hidden={{to:'wipe',preview:preview.signature}} onDone={()=>setPw('')}><Submit className="btn bad full">Xóa</Submit></Form>}
 <p className="small muted">Nếu phạm vi thay đổi sau khi mở trang, thao tác bị chặn. Tải lại để xem số liệu mới.</p></Sheet>}</div>;
}
