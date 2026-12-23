import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { attachNfc, recall } from '@/actions/workshop';
import { ActButton, Field, Form, Sheet, Submit } from '@/components/client';
import { NfcWriter } from '@/components/nfc-writer';
import { NfcReader } from '@/components/nfc-reader';
import { Bar, Kv, Qr, Thumb } from '@/components/ui';
import { db, passports, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { cityName, day, EVENT, num, when } from '@/lib/format';
import { cleanCode, planOf, riskOf, showCode, siteUrl } from '@/lib/passport';
export const metadata = { title: 'Hộ chiếu' };
export default async function Page({ params }: { params: Promise<{ slug: string; code: string }> }) {
  const { slug, code } = await params, { workshop: w, isOwner } = await pageWorkshop(slug), b = `/xuong/${slug}/ho-chieu`;
  const p = await db.query.passports.findFirst({ where: and(eq(passports.code, cleanCode(code)), eq(passports.workshopId, w.id)), with: { events: { orderBy: (e, { asc }) => asc(e.id) }, tag: true } });
  if (!p) notFound();
  const city = sql<string>`coalesce(${scans.city}, 'Không rõ')`;
  const [plan, risk, [{ n }], cities] = await Promise.all([planOf(w.id), riskOf(p.id), db.select({ n: count() }).from(scans).where(eq(scans.passportId, p.id)), db.select({ city, n: count() }).from(scans).where(eq(scans.passportId, p.id)).groupBy(sql`1`).orderBy(desc(count())).limit(8)]);
  const s = p.snapshot;
  return <main className="page"><Bar title={`Số ${p.serial}`} back={`${b}/lo/${p.batchId}`} /><div className="stack l">
    {risk.watch && <p className="msg err"><b>Tem này có thể đã bị sao chép</b>{risk.people} người ở {risk.cities} nơi đã quét trong 7 ngày. Nếu món đồ vẫn ở xưởng, hãy thu hồi hộ chiếu và cấp cái mới.</p>}
    {p.status === 'recalled' && <p className="msg err"><b>Đã thu hồi</b>{p.recallNote}</p>}
    <div className="card row top"><Thumb id={s.product.images[0]} craft={s.product.craft} /><div className="grow"><h2>{s.product.name}</h2><p className="muted">Làm xong {day(s.madeOn)}</p></div></div>
    <div className="card stack" style={{ justifyItems: 'center' }}><Qr text={`${await siteUrl()}/p/${p.code}`} size={190} label={`Mã QR của hộ chiếu ${showCode(p.code)}`} /><div style={{ width: '100%' }}><Kv rows={[['Mã hộ chiếu', <b key="c" className="num">{showCode(p.code)}</b>], ['Mã sở hữu', p.ownerId ? 'Đã dùng' : <b key="k" className="num">{p.claimCode}</b>], ['Chủ sở hữu', p.ownerId ? 'Đã có chủ' : 'Chưa có'], ['Lượt quét', num(n)], ['Tem NFC', p.tag ? `${p.tag.uid}${p.tag.virtual ? ' (tem thử)' : ''}` : 'Chưa gắn']]} /></div>{!p.ownerId && <p className="small muted">Chỉ đưa mã sở hữu cho người mua.</p>}</div>
    <div className="stack"><Link className="btn alt" href={`/p/${p.code}`}>Xem như người mua</Link>
      {!p.tag && p.status === 'active' && (plan.nfc ? <Sheet title="Gắn tem NFC chống giả" trigger="Gắn tem NFC chống giả"><p>Dùng chip CHẠM đã cấp cho cơ sở. Số chip gồm 14 ký tự, in trên cuộn tem.</p><Form action={attachNfc} hidden={{ w: slug, id: p.id }}><Field label="Số chip" name="uid" autoCapitalize="characters" autoComplete="off" placeholder="04 A1 B2 C3 D4 E5 F6" /><NfcReader /><Submit>Gắn vào hộ chiếu này</Submit></Form></Sheet> : <Link className="btn alt" href={`/xuong/${slug}/goi`}>Nâng gói để gắn tem NFC</Link>)}
      {p.status === 'active' && <NfcWriter url={`${await siteUrl()}/p/${p.code}`} />}
      {isOwner && (p.status === 'active' ? <Sheet title="Thu hồi hộ chiếu?" trigger="Thu hồi" className="btn bad"><p>Ai quét tem cũng sẽ thấy cảnh báo và lý do bạn ghi.</p><Form action={recall} hidden={{ w: slug, id: p.id, to: 'recalled' }}><Field label="Lý do" name="note" area rows={3} placeholder="Ví dụ: tem bị mất trước khi dán" /><Submit className="btn bad full">Thu hồi</Submit></Form></Sheet> : <ActButton action={recall} hidden={{ w: slug, id: p.id, to: 'active' }} className="btn alt full">Khôi phục hộ chiếu</ActButton>)}</div>
    {cities.length > 0 && <section className="stack"><h2>Nơi đã quét</h2><div className="card"><Kv rows={cities.map((c) => [cityName(c.city), `${num(c.n)} lượt`])} /></div></section>}
    <section className="stack"><h2>Nhật ký</h2><div className="card"><ol className="trail">{p.events.map((e) => <li key={e.id}><div><b className="b">{EVENT[e.type]}</b><p className="small muted">{when(e.at)}{e.detail ? `. ${e.detail}` : ''}</p></div></li>)}</ol></div></section>
  </div></main>;
}
