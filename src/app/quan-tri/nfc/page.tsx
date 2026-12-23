import { desc } from 'drizzle-orm';
import { addTags, addTestTag, setTag } from '@/actions/admin';
import { ActButton, Copy, Field, Form, Select, Sheet, Submit } from '@/components/client';
import { TapButton } from '@/components/gift';
import { Bar, Empty } from '@/components/ui';
import { db, nfcTags, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { tagKeys } from '@/lib/nfc';
import { showCode, siteUrl } from '@/lib/passport';
import { nfcMaster } from '@/lib/tap';
export const metadata = { title: 'Chip NFC' };
export default async function Page() {
  await pageAdmin();
  const [tags, ws, master, base] = await Promise.all([db.query.nfcTags.findMany({ orderBy: desc(nfcTags.createdAt), limit: 100, with: { workshop: { columns: { name: true } }, passport: { columns: { code: true } } } }), db.select({ id: workshops.id, name: workshops.name }).from(workshops).orderBy(workshops.name), nfcMaster(), siteUrl()]);
  const opt = Object.fromEntries(ws.map((w) => [w.id, w.name])), hex = (b: Buffer) => b.toString('hex').toUpperCase(), url = `${base}/t?e=${'0'.repeat(32)}&m=${'0'.repeat(16)}`;
  const at = (k: string) => url.replace(/^https?:\/\//, '').indexOf(k) + k.length;
  return <main className="page"><Bar title="Chip NFC" back="/quan-tri/them" /><div className="stack l"><p>Dùng chip NTAG 424 DNA. Mỗi lần chạm, chip tự tạo mã mới nên chép đường dẫn cũng không dùng lại được.</p>
    <div className="stack"><Sheet title="Cấp chip cho cơ sở" trigger="Cấp chip cho cơ sở" className="btn full"><Form action={addTags} reset><Select label="Cơ sở" name="workshop" options={opt} empty="Chọn cơ sở" /><Field label="Số chip" name="uids" area rows={5} hint="Mỗi dòng một số, 14 ký tự bắt đầu bằng 04." autoCapitalize="characters" /><Submit>Cấp chip</Submit></Form></Sheet><Sheet title="Tạo tem thử" trigger="Tạo tem thử, không cần chip"><p>Tem thử dùng đúng cách tính của chip thật, để trình diễn khi chưa có chip. Trang hộ chiếu ghi rõ đây là tem thử.</p><Form action={addTestTag}><Select label="Cơ sở" name="workshop" options={opt} empty="Chọn cơ sở" /><Submit>Tạo tem thử</Submit></Form></Sheet></div>
    <section className="stack"><h2>Danh sách chip</h2>{tags.length ? <div className="list">{tags.map((t) => <div key={t.id} style={{ display: 'grid' }} className="stack s"><div className="between"><b className="num" style={{ fontSize: 15 }}>{t.uid}</b><span className={`tag ${t.disabled ? 'bad' : t.passport ? 'ok' : 'off'}`}>{t.disabled ? 'Khóa' : t.passport ? 'Đã gắn' : 'Chưa gắn'}</span></div><span className="small muted">{t.workshop?.name ?? 'Không có cơ sở'}{t.passport ? `, hộ chiếu ${showCode(t.passport.code)}` : ''}. Đã chạm {t.counter} lần.</span><div className="btns">{t.virtual ? <TapButton id={t.id} /> : <Sheet title="Khóa để ghi chip" trigger="Khóa ghi chip" className="btn alt sm"><p className="small">Dùng ứng dụng ghi NTAG 424 DNA của NXP. Không gửi khóa này cho ai ngoài người ghi chip.</p>{([['Khóa 1 (SDM Meta Read)', hex(tagKeys(master, '').meta)], ['Khóa 2 (SDM File Read)', hex(tagKeys(master, t.uid).file)], ['Đường dẫn NDEF', url]] as const).map(([k, v]) => <div key={k} className="stack s"><div className="between"><b className="b small">{k}</b><Copy text={v} /></div><p className="hash">{v}</p></div>)}<p className="small muted">Phần PICCData ghi vào sau “e=” (32 ký tự), phần CMAC ghi vào sau “m=” (16 ký tự). MAC tính trên chuỗi rỗng. Vị trí tính từ sau https://: {at('?e=')} và {at('&m=')}.</p></Sheet>}<ActButton action={setTag} hidden={{ id: t.id, to: t.disabled ? 'on' : 'off' }} className="btn alt sm">{t.disabled ? 'Mở khóa' : 'Khóa chip'}</ActButton></div></div>)}</div> : <Empty title="Chưa có chip nào" />}</section></div></main>;
}
