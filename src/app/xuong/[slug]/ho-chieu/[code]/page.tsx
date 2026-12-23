import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { attachNfc, recall, saveNote } from '@/actions/workshop';
import { ActButton, Field, Form, Sheet, Submit } from '@/components/client';
import { NfcWriter } from '@/components/nfc-writer';
import { NfcReader } from '@/components/nfc-reader';
import { Bar, Kv, Qr, Thumb } from '@/components/ui';
import { db, passports, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { cityName, EVENT } from '@/lib/format';
import { cleanCode, planOf, riskOf, showCode, siteUrl } from '@/lib/passport';
export const generateMetadata = metaT('Hộ chiếu');
export default async function Page({ params }: { params: Promise<{ slug: string; code: string }> }) {
  const { T, t, day, num, when } = await getF();
  const { slug, code } = await params, { workshop: w, isOwner, user } = await pageWorkshop(slug), b = `/xuong/${slug}/ho-chieu`;
  const p = await db.query.passports.findFirst({ where: and(eq(passports.code, cleanCode(code)), eq(passports.workshopId, w.id)), with: { events: { orderBy: (e, { asc }) => asc(e.id) }, tag: true } });
  if (!p) notFound();
  const city = sql<string>`coalesce(${scans.city}, 'Không rõ')`;
  const [plan, risk, [{ n }], cities] = await Promise.all([planOf(w.id), riskOf(p.id), db.select({ n: count() }).from(scans).where(eq(scans.passportId, p.id)), db.select({ city, n: count() }).from(scans).where(eq(scans.passportId, p.id)).groupBy(sql`1`).orderBy(desc(count())).limit(8)]);
  const s = p.snapshot;
  return <main className="page"><Bar title={T("Số {0}", p.serial)} back={`${b}/lo/${p.batchId}`} /><div className="stack l">
    {risk.watch && <p className="msg err"><b>{t("Lượt mở bất thường, cần kiểm tra","Unusual openings; review needed")}</b>{t(`${num(risk.people)} mã trình duyệt khác nhau và ${num(risk.cities)} thành phố ước lượng trong 7 ngày. Có thể gồm thử nghiệm; chưa chứng minh tem bị chép. Đối chiếu món đồ trước khi quyết định thu hồi.`,`${num(risk.people)} distinct browser tokens and ${num(risk.cities)} estimated cities in 7 days. May include tests; not proof of copying. Check the piece before deciding to recall.`)}</p>}
    {p.status === 'recalled' && <p className="msg err"><b>{T("Đã thu hồi")}</b>{p.recallNote}</p>}
    <div className="card row top"><Thumb id={s.product.images[0]} craft={s.product.craft} /><div className="grow"><h2>{s.product.name}</h2><p className="muted">{T("Làm xong {0}", day(s.madeOn))}</p></div></div>
    <div className="card stack" style={{ justifyItems: 'center' }}><Qr text={`${await siteUrl()}/p/${p.code}`} size={190} label={T("Mã QR của hộ chiếu {0}", showCode(p.code))} /><div style={{ width: '100%' }}><Kv rows={[[T("Mã hộ chiếu"), <b key="c" className="num">{showCode(p.code)}</b>], [T("Mã sở hữu"), p.ownerId ? T("Đã dùng") : <b key="k" className="num">{user.guest ? '••••••' : p.claimCode}</b>], [T("Chủ sở hữu"), p.ownerId ? T("Đã có chủ") : T("Chưa có")], [t("Lượt mở hộ chiếu","Passport openings"), num(n)], ['Tem NFC', p.tag ? `${p.tag.uid}${p.tag.virtual ? T(" (tem thử)") : ''}` : T("Chưa gắn")]]} /></div>{!p.ownerId && <p className="small muted">{T("Chỉ đưa mã sở hữu cho người mua.")}</p>}</div>
    <p className="small muted">{w.demo?t("Hồ sơ minh họa; số liệu chỉ để xem thử.","Demo record; figures are illustrative."):t("Tổng lượt mở có thể gồm thử nghiệm và dữ liệu cũ chưa phân loại. Không phải số người mua.","Opening totals may include tests and unclassified legacy records; not a buyer count.")}</p>
    <section className="card"><Form action={saveNote} hidden={{ w: slug, id: p.id }}><Field label={T("Ghi chú riêng của xưởng")} name="note" area rows={2} optional maxLength={500} defaultValue={p.note} placeholder={T("Bán cho cô Lan ngày 12/3, hóa đơn 0045")} hint={T("Chỉ người trong xưởng thấy. Khách xin lại mã thì dòng này hiện ngay cạnh yêu cầu để đối chiếu.")} /><Submit className="btn alt">{T("Lưu ghi chú")}</Submit></Form></section>
    <div className="stack"><Link className="btn alt" href={`/p/${p.code}`}>{T("Xem như người mua")}</Link>
      {!p.tag && p.status === 'active' && (plan.nfc ? <Sheet title={T("Gắn tem NFC chống giả")} trigger={T("Gắn tem NFC chống giả")}><p>{T("Dùng chip CHẠM đã cấp cho xưởng. Số chip gồm 14 ký tự, in trên cuộn tem.")}</p><Form action={attachNfc} hidden={{ w: slug, id: p.id }}><Field label={T("Số chip")} name="uid" autoCapitalize="characters" autoComplete="off" placeholder={T("04 A1 B2 C3 D4 E5 F6")} /><NfcReader /><Submit>{T("Gắn vào hộ chiếu này")}</Submit></Form></Sheet> : <Link className="btn alt" href={`/xuong/${slug}/goi`}>{T("Nâng gói để gắn tem NFC")}</Link>)}
      {p.status === 'active' && <NfcWriter url={`${await siteUrl()}/p/${p.code}`} />}
      {isOwner && (p.status === 'active' ? <Sheet title={T("Thu hồi hộ chiếu?")} trigger={T("Thu hồi")} className="btn bad"><p>{T("Ai quét tem cũng sẽ thấy cảnh báo và lý do bạn ghi.")}</p><Form action={recall} hidden={{ w: slug, id: p.id, to: 'recalled' }}><Field label={T("Lý do")} name="note" area rows={3} placeholder={T("Ví dụ: tem bị mất trước khi dán")} /><Submit className="btn bad full">{T("Thu hồi")}</Submit></Form></Sheet> : <ActButton action={recall} hidden={{ w: slug, id: p.id, to: 'active' }} className="btn alt full" sure={T("Người quét tem sẽ không còn thấy cảnh báo nữa.")}>{T("Khôi phục hộ chiếu")}</ActButton>)}</div>
    {cities.length > 0 && <section className="stack"><h2>{T("Nơi đã quét")}</h2><div className="card"><Kv rows={cities.map((c) => [cityName(c.city), T("{0} lượt", num(c.n))])} /></div></section>}
    <section className="stack"><h2>{T("Nhật ký")}</h2><div className="card"><ol className="trail">{p.events.map((e) => <li key={e.id}><div><b className="b">{T(EVENT[e.type])}</b><p className="small muted">{when(e.at)}{e.detail ? `. ${e.detail}` : ''}</p></div></li>)}</ol></div></section>
  </div></main>;
}
