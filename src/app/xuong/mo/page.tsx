import { createWorkshop } from '@/actions/workshop';
import { Form, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { WorkshopFields } from '@/components/workshop-form';
import { db, villages } from '@/db';
import { pageUser } from '@/lib/auth';
import { FREE_PASSPORTS } from '@/lib/format';
export const metadata = { title: 'Mở cơ sở' };
export default async function Page() {
  const u = await pageUser('/xuong/mo');
  return <main className="page bare"><Bar title="Mở cơ sở" back="/tai-khoan" /><div className="stack"><p>CHẠM xem hồ sơ và gọi xác minh trước khi duyệt. Sau đó bạn được cấp thử {FREE_PASSPORTS} hộ chiếu miễn phí.</p><Form action={createWorkshop}><WorkshopFields phone={u.phone} villages={await db.query.villages.findMany({ orderBy: villages.name })} /><Submit>Gửi hồ sơ</Submit></Form></div></main>;
}
