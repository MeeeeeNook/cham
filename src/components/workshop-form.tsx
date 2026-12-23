import { CRAFTS, PROVINCES } from '@/lib/format';
import { Field, Images, Select, Submit } from './client';
import { Wizard } from './wizard';
type W = { name: string; craft: string; villageId: string | null; address: string; province: string; phone: string; about: string; founded: number | null; coverId: string | null };
type P = { w?: W; villages: { id: string; name: string; province: string }[]; phone?: string | null };
const parts = ({ w, villages, phone }: P) => ({
  who: <><Field label="Tên cơ sở" name="name" defaultValue={w?.name} placeholder="Ví dụ: Gốm nhà Thảo" maxLength={80} /><Select label="Nghề" name="craft" options={CRAFTS} empty="Chọn nghề" defaultValue={w?.craft ?? ''} /><Field label="Số điện thoại xưởng" name="phone" type="tel" defaultValue={w?.phone ?? phone ?? ''} hint="CHẠM gọi số này để xác minh. Người mua thấy số này trên đơn hàng của họ." /></>,
  where: <><Select label="Làng nghề" name="village" options={Object.fromEntries(villages.map((v) => [v.id, `${v.name}, ${v.province}`]))} empty="Không thuộc làng nào trong danh sách" defaultValue={w?.villageId ?? ''} /><Select label="Tỉnh, thành phố" name="province" options={PROVINCES} empty="Chọn tỉnh thành" defaultValue={w?.province ?? ''} /><Field label="Địa chỉ xưởng" name="address" defaultValue={w?.address} autoComplete="street-address" /></>,
  story: <><Images name="cover" max={1} label="Ảnh xưởng" initial={w?.coverId ? [w.coverId] : []} /><Field label="Giới thiệu" name="about" area optional voice defaultValue={w?.about} maxLength={2000} hint="Bấm micro để nói thay vì gõ. CHẠM sẽ dịch sang tiếng Anh giúp bạn." /><Field label="Năm bắt đầu làm nghề" name="founded" inputMode="numeric" optional defaultValue={w?.founded ?? ''} /></>,
});
export function WorkshopFields(p: P) { const x = parts(p); return <>{x.who}{x.where}{x.story}</>; }
export function WorkshopWizard(p: P) {
  const x = parts(p);
  return <Wizard submit={<Submit className="btn">Gửi hồ sơ</Submit>} steps={[
    { title: 'Cơ sở của bạn', need: { name: 'tên cơ sở', craft: 'nghề', phone: 'số điện thoại' }, node: x.who },
    { title: 'Xưởng ở đâu?', need: { province: 'tỉnh thành', address: 'địa chỉ' }, node: x.where },
    { title: 'Kể về xưởng', text: 'Bỏ trống cũng được, bạn bổ sung sau khi duyệt.', node: x.story },
  ]} />;
}
