import type { Metadata } from 'next';
import { GuestMailAccess } from './access';
export const metadata: Metadata = { title: 'CHẠM', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Page() { return <main className="wrap" style={{ maxWidth: 560, margin: '5vh auto', padding: 24 }}><GuestMailAccess /></main>; }
