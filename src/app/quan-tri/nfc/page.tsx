import { and, desc, eq, gt, isNotNull, isNull } from 'drizzle-orm';
import { addTags, addTestTag, dropWriter, setTag } from '@/actions/admin';
import { ActButton, Copy, Field, Form, Select, Sheet, Submit } from '@/components/client';
import { ChipButton } from '@/components/chip-button';
import { TapButton } from '@/components/gift';
import { Bar, Empty } from '@/components/ui';
import { db, nfcTags, nfcWriters, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { tagKeys } from '@/lib/nfc';
import { showCode, siteUrl } from '@/lib/passport';
import { nfcMaster } from '@/lib/tap';
import { chipUrl } from '@/lib/writer';
import { getF } from '@/lib/lang';
export const metadata = { title: 'Chip NFC' };
export default async function Page() {
  await pageAdmin();
  const { when } = await getF();
  const [tags, ws, master, base, writers] = await Promise.all([db.query.nfcTags.findMany({ orderBy: desc(nfcTags.createdAt), limit: 100, with: { workshop: { columns: { name: true } }, passport: { columns: { code: true } } } }), db.select({ id: workshops.id, name: workshops.name }).from(workshops).orderBy(workshops.name), nfcMaster(), siteUrl(), db.select().from(nfcWriters).where(and(isNotNull(nfcWriters.token), isNull(nfcWriters.workshopId), gt(nfcWriters.expiresAt, new Date()))).orderBy(desc(nfcWriters.createdAt))]);
  const opt = Object.fromEntries(ws.map((w) => [w.id, w.name])), hex = (b: Buffer) => b.toString('hex').toUpperCase(), url = chipUrl(base);
  const at = (k: string) => url.replace(/^https?:\/\//, '').indexOf(k) + k.length;
  return <main className="page"><Bar title="Chip NFC" back="/quan-tri/them" /><div className="stack l"><p>Dùng chip NTAG 424 DNA. Mỗi lần chạm, chip tự tạo mã mới nên chép đường dẫn cũng không dùng lại được.</p>
    <section className="stack"><h2>Ghi chip mới</h2><p>Áp từng chip mới vào lưng máy, app tự ghi đường dẫn, nạp khóa và khóa chip. Chip thuộc về xưởng bạn chọn trong app.</p><ChipButton>Ghi chip</ChipButton>{writers.length > 0 && <div className="list">{writers.map((w) => <div key={w.id} className="between"><span><b>{w.device}</b><br /><span className="small muted">Ghi được tới {when(w.expiresAt)}</span></span><ActButton action={dropWriter} hidden={{ id: w.id }} className="btn alt sm">Ngắt</ActButton></div>)}</div>}</section>
    <div className="stack"><Sheet title="Cấp chip cho xưởng" trigger="Nhập số chip bằng tay" className="btn alt full"><Form action={addTags} reset><Select label="Xưởng" name="workshop" options={opt} empty="Chọn xưởng" /><Field label="Số chip" name="uids" area rows={5} hint="Mỗi dòng một số, 14 ký tự bắt đầu bằng 04." autoCapitalize="characters" /><Submit>Cấp chip</Submit></Form></Sheet><Sheet title="Tạo tem ảo" trigger="Tạo tem ảo, không cần chip"><p>Tem ảo dùng đúng cách tính của chip thật, để trình diễn khi chưa có chip. Trang hộ chiếu ghi rõ đây là tem ảo.</p><Form action={addTestTag}><Select label="Xưởng" name="workshop" options={opt} empty="Chọn xưởng" /><Submit>Tạo tem ảo</Submit></Form></Sheet></div>
    <section className="stack"><h2>Danh sách chip</h2>{tags.length ? <div className="list">{tags.map((t) => <div key={t.id} style={{ display: 'grid' }} className="stack s"><div className="between"><b className="num" style={{ fontSize: 15 }}>{t.uid}</b><span className={`tag ${t.disabled ? 'bad' : t.passport ? 'ok' : 'off'}`}>{t.disabled ? 'Khóa' : t.passport ? 'Đã gắn' : 'Chưa gắn'}</span></div><span className="small muted">{t.workshop?.name ?? 'Không có xưởng'}{t.passport ? `, hộ chiếu ${showCode(t.passport.code)}` : ''}. Đã chạm {t.counter} lần.{t.virtual ? '' : t.writtenAt ? (t.writtenUrl === base ? ` Ghi xong ${when(t.writtenAt)}.` : ' Trong chip là địa chỉ web cũ, chạm lại bằng app để đổi.') : ' Chưa ghi bằng app.'}</span><div className="btns">{t.virtual ? <TapButton id={t.id} /> : <Sheet title="Khóa để ghi chip" trigger="Khóa ghi chip" className="btn alt sm"><p className="small">Dùng ứng dụng ghi NTAG 424 DNA của NXP. Không gửi khóa này cho ai ngoài người ghi chip.</p>{([['Khóa 1 (SDM Meta Read)', hex(tagKeys(master, '').meta)], ['Khóa 2 (SDM File Read)', hex(tagKeys(master, t.uid).file)], ['Đường dẫn NDEF', url]] as const).map(([k, v]) => <div key={k} className="stack s"><div className="between"><b className="b small">{k}</b><Copy text={v} /></div><p className="hash">{v}</p></div>)}<p className="small muted">Phần PICCData ghi vào sau “e=” (32 ký tự), phần CMAC ghi vào sau “m=” (16 ký tự). MAC tính trên chuỗi rỗng. Vị trí tính từ sau https://: {at('?e=')} và {at('&m=')}.</p></Sheet>}<ActButton action={setTag} hidden={{ id: t.id, to: t.disabled ? 'on' : 'off' }} className="btn alt sm">{t.disabled ? 'Mở khóa' : 'Khóa chip'}</ActButton></div></div>)}</div> : <Empty title="Chưa có chip nào" />}</section></div></main>;
}
