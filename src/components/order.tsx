import { when } from '@/lib/format';
type O = { status: string; createdAt: Date; confirmedAt: Date | null; shippedAt: Date | null; doneAt: Date | null; cancelledAt: Date | null; cancelReason: string | null; carrier: string | null; tracking: string | null; payment: string; paidAt: Date | null };
export function OrderSteps({ o }: { o: O }) {
  const rows: [string, Date | null, string?][] = o.status === 'cancelled'
    ? [['Đặt hàng', o.createdAt], ...(o.confirmedAt ? [['Cơ sở xác nhận', o.confirmedAt] as [string, Date]] : []), ['Đã hủy', o.cancelledAt, o.cancelReason ?? '']]
    : [['Đặt hàng', o.createdAt], ['Cơ sở xác nhận', o.confirmedAt], ['Gửi hàng', o.shippedAt, [o.carrier, o.tracking].filter(Boolean).join(', ')], ['Đã nhận hàng', o.doneAt]];
  return <section className="card"><ol className="trail">{rows.map(([t, d, x]) => <li key={t} style={d ? undefined : { opacity: .45 }}><div><b className="b">{t}</b><p className="small muted">{d ? when(d) : 'Chưa tới bước này'}{x ? `. ${x}` : ''}</p></div></li>)}</ol></section>;
}
