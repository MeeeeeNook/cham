'use client';
import { useF } from './lang';

type O = { status: string; createdAt: Date; confirmedAt: Date | null; shippedAt: Date | null; doneAt: Date | null; cancelledAt: Date | null; cancelReason: string | null; carrier: string | null; tracking: string | null; payment: string; paidAt: Date | null };
export function OrderSteps({ o }: { o: O }) {
  const { t, when } = useF();
  const rows: [string, Date | null, string?][] = o.status === 'cancelled'
    ? [[t('Đặt hàng', 'Place order'), o.createdAt], ...(o.confirmedAt ? [[t('Cơ sở xác nhận', 'Workshop confirmed'), o.confirmedAt] as [string, Date]] : []), [t('Đã hủy', 'Cancelled'), o.cancelledAt, o.cancelReason ?? '']]
    : [[t('Đặt hàng', 'Place order'), o.createdAt], [t('Cơ sở xác nhận', 'Workshop confirmed'), o.confirmedAt], [t('Gửi hàng', 'Shipped'), o.shippedAt, [o.carrier, o.tracking].filter(Boolean).join(', ')], [t('Đã nhận hàng', 'Delivered'), o.doneAt]];
  return <section className="card"><ol className="trail">{rows.map(([k, d, x]) => <li key={k} style={d ? undefined : { opacity: .45 }}><div><b className="b">{k}</b><p className="small muted">{d ? when(d) : t('Chưa tới bước này', 'Not yet')}{x ? `. ${x}` : ''}</p></div></li>)}</ol></section>;
}
