import { createWorkshop } from '@/actions/workshop';
import { Form } from '@/components/client';
import { LangMenu } from '@/components/site-nav';
import { Bar } from '@/components/ui';
import { WorkshopWizard } from '@/components/workshop-form';
import { db, villages } from '@/db';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import '../../site.css';
export const generateMetadata = meta('Mở xưởng', 'Open a workshop');
export default async function Page() {
  const u = await pageUser('/xuong/mo'), { t } = await getF();
  return <main className="page bare"><Bar title={t('Mở xưởng', 'Open a workshop')} back="/xuong"><LangMenu /></Bar><Form action={createWorkshop}><WorkshopWizard phone={u.phone} villages={await db.query.villages.findMany({ orderBy: villages.name })} /></Form></main>;
}
