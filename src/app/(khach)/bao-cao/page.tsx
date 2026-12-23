import { report } from '@/actions/buyer';
import { Field, Form, Images, Select, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { getUser } from '@/lib/auth';
import { REPORT_REASON } from '@/lib/format';
import { one, type SP } from '@/lib/query';
export const metadata = { title: 'Báo cáo' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await getUser(), ma = one((await searchParams).ma).slice(0, 20);
  return <main className="page"><Bar title="Báo món đồ đáng ngờ" back="/kham-pha" /><Form action={report} reset><Select label="Chuyện gì xảy ra?" name="reason" options={REPORT_REASON} empty="Chọn lý do" /><Field label="Mã hộ chiếu" name="code" defaultValue={ma} optional autoCapitalize="characters" /><Field label="Kể thêm" name="detail" area voice hint="Mua ở đâu, khi nào, điểm nào không khớp." />{u ? <Images name="image" max={1} label="Ảnh món đồ hoặc tem" /> : null}<Field label="Số điện thoại hoặc email của bạn" name="contact" optional defaultValue={u?.phone ?? u?.email ?? ''} hint="Để CHẠM báo lại kết quả." /><Submit>Gửi báo cáo</Submit></Form></main>;
}
