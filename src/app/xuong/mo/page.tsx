import { createWorkshop } from '@/actions/workshop';
import { LangProvider } from '@/components/lang';
import { Form } from '@/components/client';
import { Bar } from '@/components/ui';
import { WorkshopWizard } from '@/components/workshop-form';
import { db, villages } from '@/db';
import { pageUser } from '@/lib/auth';
export const metadata = { title: 'Mở cơ sở' };
export default async function Page() {
  const u = await pageUser('/xuong/mo');
  return <LangProvider lang="vi"><main className="page bare" lang="vi"><Bar title="Mở cơ sở" back="/xuong" /><Form action={createWorkshop}><WorkshopWizard phone={u.phone} villages={await db.query.villages.findMany({ orderBy: villages.name })} /></Form></main></LangProvider>;
}
