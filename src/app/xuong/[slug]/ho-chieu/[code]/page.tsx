import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { attachNfc, recall, saveNote } from '@/actions/workshop';
import { ActButton, Field, Form, Select, Sheet, Submit } from '@/components/client';
import { dropPlain, moveStock } from '@/actions/stock';
import { ChipButton } from '@/components/chip-button';
import { SaveTag } from '@/components/save-tag';
import { NfcWriter } from '@/components/nfc-writer';
import { NfcReader } from '@/components/nfc-reader';
import { Bar, Kv, Qr, Thumb } from '@/components/ui';
import { db, passports, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { cityName, EVENT } from '@/lib/format';
import { places, whereIs, WHY } from '@/lib/stock';
import QRCode from 'qrcode';
import { cleanCode, planOf, riskOf, showCode, siteUrl } from '@/lib/passport';
export const generateMetadata = metaT('Hộ chiếu');
export default async function Page({ params }: { params: Promise<{ slug: string; code: string }> }) {
  const { T, t, day, num, when, lang } = await getF();
  const { slug, code } = await params, { workshop: w, isOwner, user } = await pageWorkshop(slug), b = `/xuong/${slug}/ho-chieu`;
  const p = await db.query.passports.findFirst({ where: and(eq(passports.code, cleanCode(code)), eq(passports.workshopId, w.id)), with: { events: { orderBy: (e, { asc }) => asc(e.id) }, tag: true } });
  if (!p) notFound();
  const city = sql<string>`coalesce(${scans.city}, 'Không rõ')`;
  const [plan, risk, [{ n }], cities] = await Promise.all([planOf(w.id), riskOf(p.id), db.select({ n: count() }).from(scans).where(eq(scans.passportId, p.id)), db.select({ city, n: count() }).from(scans).where(eq(scans.passportId, p.id)).groupBy(sql`1`).orderBy(desc(count())).limit(8)]);
  const s = p.snapshot, at = whereIs(p), i = lang === 'en' ? 1 : 0, link = `${await siteUrl()}/p/${p.code}`, spots = at === 'in' || at === 'out' ? await places(w.id) : [], svg = await QRCode.toString(link, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
  return <main className="page"><Bar title={T("Số {0}", p.serial)} back={`${b}/lo/${p.batchId}`} /><div className="stack l">
    {risk.watch && <p className="msg err"><b>{T("Tem này có thể đã bị sao chép")}</b>{T("{0} người ở {1} nơi đã quét trong 7 ngày. Nếu món đồ vẫn ở xưởng, hãy thu hồi hộ chiếu và cấp cái mới.", risk.people, risk.cities)}</p>}
    {p.status === 'recalled' && <p className="msg err"><b>{T("Đã thu hồi")}</b>{p.recallNote}</p>}
    <div className="card row top"><Thumb id={s.product.images[0]} craft={s.product.craft} /><div className="grow"><h2>{s.product.name}</h2><p className="muted">{T("Làm xong {0}", day(s.madeOn))}</p></div></div>
    <div className="card stack" style={{ justifyItems: 'center' }}><Qr text={`${await siteUrl()}/p/${p.code}`} size={190} label={T("Mã QR của hộ chiếu {0}", showCode(p.code))} /><div style={{ width: '100%' }}><Kv rows={[[T("Mã hộ chiếu"), <b key="c" className="num">{showCode(p.code)}</b>], [T("Mã sở hữu"), p.ownerId ? T("Đã dùng") : <b key="k" className="num">{user.guest ? '••••••' : p.claimCode}</b>], [T("Chủ sở hữu"), p.ownerId ? T("Đã có chủ") : T("Chưa có")], [T("Lượt quét"), num(n)], ['Tem NFC', p.tag ? `${p.tag.uid}${p.tag.virtual ? T(" (tem thử)") : ''}` : p.plainAt ? t(`Thẻ thường ${p.plainUid}`, `Ordinary tag ${p.plainUid}`) : T("Chưa gắn")]]} /></div>{!p.ownerId && <p className="small muted">{T("Chỉ đưa mã sở hữu cho người mua.")}</p>}</div>
    <div className="stack">{!p.tag && p.status === 'active' && <ChipButton w={slug} code={p.code}>{p.plainAt ? t('Ghi lại thẻ NFC', 'Write the NFC tag again') : t('Ghi thẻ NFC cho món này', 'Write an NFC tag for this piece')}</ChipButton>}{p.status === 'active' && <div className="btns"><Link className="btn alt" href={`/in/${p.batchId}?so=${p.code}`}>{t('In tem này', 'Print this tag')}</Link><SaveTag svg={svg} name={s.product.name} line={`Số ${p.serial}, ${s.workshop.name}`} code={showCode(p.code)} /></div>}</div>
    <section className="stack"><h2>{t('Trong kho', 'Stock')}</h2><div className="card stack"><p>{at === 'in' ? (p.place ? t(`Đang cất ở ${p.place}.`, `Kept at ${p.place}.`) : t('Đang trong kho, chưa ghi chỗ để.', 'In stock, no place recorded.')) : at === 'out' ? t(`Đã xuất ${when(p.outAt!)}: ${WHY[p.outWhy]?.[0].toLowerCase()}.`, `Left ${when(p.outAt!)}: ${WHY[p.outWhy]?.[1].toLowerCase()}.`) : at === 'owned' ? t('Đã có người mua đứng tên nên không còn trong kho.', 'A buyer owns this piece, so it is not in stock.') : t('Hộ chiếu đã thu hồi nên không tính vào kho.', 'Recalled, so it is not counted.')}</p>
      {(at === 'in' || at === 'out') && <div className="btns"><Sheet title={at === 'in' ? t('Đổi chỗ để', 'Change place') : t('Nhập lại kho', 'Store again')} trigger={at === 'in' ? t('Đổi chỗ để', 'Change place') : t('Nhập lại kho', 'Store again')}><Form action={moveStock} hidden={{ w: slug, codes: p.code, kind: 'in' }}><label className="field"><span>{t('Cất ở đâu?', 'Where is it kept?')}</span><input className="in" name="place" list="cho-de" maxLength={60} defaultValue={p.place} placeholder={t('Ví dụ: Kệ 2, cửa hàng Hàng Gai', 'Example: Shelf 2, Hàng Gai shop')} /><datalist id="cho-de">{spots.map((x) => <option key={x.place} value={x.place} />)}</datalist></label><Submit>{t('Lưu', 'Save')}</Submit></Form></Sheet>
        {at === 'in' && <Sheet title={t('Xuất kho', 'Check out')} trigger={t('Xuất kho', 'Check out')}><Form action={moveStock} hidden={{ w: slug, codes: p.code, kind: 'out' }}><Select label={t('Vì sao xuất?', 'Why is it leaving?')} name="why" options={Object.fromEntries(Object.entries(WHY).map(([k, x]) => [k, x[i]]))} /><Submit>{t('Xuất kho', 'Check out')}</Submit></Form></Sheet>}</div>}</div></section>
    <section className="card"><Form action={saveNote} hidden={{ w: slug, id: p.id }}><Field label={T("Ghi chú riêng của xưởng")} name="note" area rows={2} optional maxLength={500} defaultValue={p.note} placeholder={T("Bán cho cô Lan ngày 12/3, hóa đơn 0045")} hint={T("Chỉ người trong xưởng thấy. Khách xin lại mã thì dòng này hiện ngay cạnh yêu cầu để đối chiếu.")} /><Submit className="btn alt">{T("Lưu ghi chú")}</Submit></Form></section>
    <div className="stack"><Link className="btn alt" href={`/p/${p.code}`}>{T("Xem như người mua")}</Link>
      {!p.tag && p.status === 'active' && (plan.nfc ? <Sheet title={T("Gắn tem NFC chống giả")} trigger={t('Gắn chip đã ghi sẵn', 'Attach a chip already written')}><p>{T("Dùng chip CHẠM đã cấp cho xưởng. Số chip gồm 14 ký tự, in trên cuộn tem.")}</p><Form action={attachNfc} hidden={{ w: slug, id: p.id }}><Field label={T("Số chip")} name="uid" autoCapitalize="characters" autoComplete="off" placeholder={T("04 A1 B2 C3 D4 E5 F6")} /><NfcReader /><Submit>{T("Gắn vào hộ chiếu này")}</Submit></Form></Sheet> : <Link className="btn alt" href={`/xuong/${slug}/goi`}>{T("Nâng gói để gắn tem NFC")}</Link>)}
      {p.plainAt && <ActButton action={dropPlain} hidden={{ w: slug, code: p.code }} className="btn alt full" sure={t('Món này sẽ không còn thẻ NFC trên hệ thống. Nhớ bóc thẻ cũ ra, vì chạm vào nó vẫn mở món này cho tới khi ghi lại.', 'This piece will no longer have an NFC tag on record. Peel the old tag off, because it still opens this piece until you rewrite it.')}>{t('Bỏ thẻ NFC', 'Remove the NFC tag')}</ActButton>}
      {p.status === 'active' && <NfcWriter url={`${await siteUrl()}/p/${p.code}`} />}
      {isOwner && (p.status === 'active' ? <Sheet title={T("Thu hồi hộ chiếu?")} trigger={T("Thu hồi")} className="btn bad"><p>{T("Ai quét tem cũng sẽ thấy cảnh báo và lý do bạn ghi.")}</p><Form action={recall} hidden={{ w: slug, id: p.id, to: 'recalled' }}><Field label={T("Lý do")} name="note" area rows={3} placeholder={T("Ví dụ: tem bị mất trước khi dán")} /><Submit className="btn bad full">{T("Thu hồi")}</Submit></Form></Sheet> : <ActButton action={recall} hidden={{ w: slug, id: p.id, to: 'active' }} className="btn alt full" sure={T("Người quét tem sẽ không còn thấy cảnh báo nữa.")}>{T("Khôi phục hộ chiếu")}</ActButton>)}</div>
    {cities.length > 0 && <section className="stack"><h2>{T("Nơi đã quét")}</h2><div className="card"><Kv rows={cities.map((c) => [cityName(c.city), T("{0} lượt", num(c.n))])} /></div></section>}
    <section className="stack"><h2>{T("Nhật ký")}</h2><div className="card"><ol className="trail">{p.events.map((e) => <li key={e.id}><div><b className="b">{T(EVENT[e.type])}</b><p className="small muted">{when(e.at)}{e.detail ? `. ${e.detail}` : ''}</p></div></li>)}</ol></div></section>
  </div></main>;
}
