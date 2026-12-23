import { Bar } from '@/components/ui';
import { Identify } from '@/components/ai';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Nhận diện bằng ảnh', 'Identify by photo');
export default async function Page() {
  const { t } = await getF();
  await pageUser('/nhan-dien'); return <main className="page"><Bar title={t('Nhận diện bằng ảnh', 'Identify by photo')} back="/kham-pha" /><Identify /></main>; }
