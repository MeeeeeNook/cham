import { Bar } from '@/components/ui';
import { Identify } from '@/components/ai';
import { pageUser } from '@/lib/auth';
export const metadata = { title: 'Nhận diện bằng ảnh' };
export default async function Page() { await pageUser('/nhan-dien'); return <main className="page"><Bar title="Nhận diện bằng ảnh" back="/kham-pha" /><Identify /></main>; }
