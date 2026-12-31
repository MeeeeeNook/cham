import Link from 'next/link';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { cache, type ReactNode } from 'react';
import { db, passports, products, villages, workshops } from '@/db';
import { getF } from '@/lib/lang';
import { lunarToSolar } from '@/lib/lunar';
import { showCode, siteUrl } from '@/lib/passport';
import { FEASTS } from '@/lib/visit';
import { Icon, Weave } from './icon';
import { Qr } from './ui';
import { VillageMap } from './village-map';
import { Phone, type WalkStep } from './walk';

/** Các khối dùng chung của trang giới thiệu, trang cho nhà bán và trang chủ. Ảnh màn hình trong public/man chụp từ web đang chạy. */
type TT = (vi: string, en: string) => string;
export const Src = ({ href, children }: { href: string; children: ReactNode }) => <a className="g-src" href={href} target="_blank" rel="noopener noreferrer">{children}<Icon n="next" s={14} /></a>;
export const Head = ({ h, children }: { h: string; children?: ReactNode }) => <div className="g-hd"><h2>{h}</h2>{children && <p>{children}</p>}</div>;

/** Một hộ chiếu đang chạy, chưa có chủ, để đưa lên trang giới thiệu. Ưu tiên tranh Đám cưới chuột vì có ảnh tĩnh đi kèm. */
export const sample = cache(async () => {
  const [r] = await db.select({ code: passports.code, serial: passports.serial, s: passports.snapshot }).from(passports)
    .innerJoin(products, eq(products.id, passports.productId)).innerJoin(workshops, eq(workshops.id, passports.workshopId))
    .where(and(eq(products.slug, 'tranh-dam-cuoi-chuot'), eq(products.status, 'active'), eq(workshops.status, 'approved'), eq(passports.status, 'active'), isNull(passports.ownerId))).orderBy(asc(passports.serial)).limit(1);
  return r ? { ...r, url: `${await siteUrl()}/p/${r.code}` } : null;
});
/** Món đồ, con tem quét được thật, và màn hình hiện ra sau khi quét. */
export async function TagAndPhone() {
  const { t, c } = await getF(), p = await sample();
  return <div className="g-hv">
    <img className="pic" src="/that/chuot-ca.jpg" width={1200} height={900} alt={t('Tranh Đông Hồ Đám cưới chuột', 'The Rats’ Wedding, a Đông Hồ folk print')} />
    <div className="g-tag">{p ? <><Qr text={p.url} size={128} label={t('Mã QR của món đồ này', 'QR code of this piece')} /><div><b>{c(p.s.product.name, p.s.product.nameEn)}</b><span>{t('Chiếc số', 'Piece no.')} {p.serial}</span><span className="num">{showCode(p.code)}</span><Link className="btn alt sm" href={`/p/${p.code}`}>{t('Mở hộ chiếu', 'Open passport')}</Link></div></> : <div><b>{t('Mỗi món một con tem', 'One tag for each piece')}</b><Link className="btn alt sm" href="/tem-mau">{t('Tem để quét thử', 'Tags to try')}</Link></div>}</div>
    <Phone n="m-ho-chieu" eager alt={t('Hộ chiếu của món đồ trên điện thoại', 'The passport of the piece on a phone')} />
  </div>;
}
export const Hero = ({ h, p, acts, children }: { h: string; p: string; acts: ReactNode; children: ReactNode }) => <section className="g-hero"><Weave id="g-wv" /><div className="wrap g-hg"><div className="tx"><h1 className="disp">{h}</h1><p className="lead">{p}</p><div className="acts">{acts}</div></div>{children}</div></section>;

/** Cùng một món: lúc rời xưởng tay không, và lúc có hộ chiếu đi kèm. */
export async function Before() {
  const { t } = await getF(), im = <img src="/that/chuot-ca.jpg" alt="" width={1200} height={900} loading="lazy" />, none = t('Không ai ghi lại', 'Nobody wrote it down');
  const rows: [string, string, string][] = [
    [t('Người làm', 'Made by'), none, t('Trần Lụa, thợ in tranh', 'Trần Lụa, printer')],
    [t('Nơi làm', 'Made in'), none, t('Xưởng Điệp Sáng, làng Đông Hồ', 'Xưởng Điệp Sáng, Đông Hồ village')],
    [t('Ý nghĩa', 'Meaning'), none, t('Đàn chuột rước dâu, mang lễ biếu mèo', 'A rat wedding that must bring gifts to the cat')],
    [t('Cách làm', 'Technique'), none, t('In ván gỗ, mỗi màu một ván', 'Woodblock, one block for each colour')],
    [t('Đang của ai', 'Owner'), none, t('Người mua đứng tên, sang tên được', 'In the buyer’s name, transferable')],
  ];
  return <div className="g-bf">{[0, 1].map((k) => <article key={k} data-on={k || undefined}><div className="im">{im}<b>{k ? t('Khi có hộ chiếu CHẠM', 'With a CHẠM passport') : t('Lúc rời xưởng hôm nay', 'Leaving the workshop today')}</b></div><dl>{rows.map((r) => <div key={r[0]}><dt>{r[0]}</dt><dd>{r[k + 1]}</dd></div>)}</dl></article>)}</div>;
}
/** Sáu bước, từ xưởng tới đời chủ sau. */
export const journey = (t: TT): WalkStep[] => {
  const x = t('Xưởng', 'Workshop'), m = t('Người mua', 'Buyer');
  return [
    { n: 'x-moi', who: x, h: t('Đăng món đồ, kể cách làm', 'List the piece and tell its story'), p: t('Chụp ảnh, nói vào điện thoại cũng được. Tiếng Việt xong thì bấm dịch rồi đọc lại bản tiếng Anh. CHẠM xem qua trước khi đăng.', 'Take photos and speak into the phone if typing is slow. Translate the Vietnamese with one button, then read the English over. We review it before it goes live.') },
    { n: 'x-cap', who: x, h: t('Cấp hộ chiếu cho từng chiếc', 'Issue a passport for each piece'), p: t('Làm 20 chiếc thì ra 20 mã khác nhau. Nội dung lúc này được đóng dấu lại, về sau không ai sửa lén được. In mã thành tem QR hoặc ghi vào chip NFC.', 'Twenty pieces get twenty different codes. The content is sealed at this moment, so nobody can quietly change it later. Print the code as a QR tag or write it to an NFC chip.') },
    { n: 'm-ho-chieu', who: m, h: t('Đưa điện thoại vào là thấy', 'Point a phone and read'), p: t('Không phải cài ứng dụng. Trang mở ra đúng chiếc đang cầm: số thứ tự, ai làm, xưởng nào, làng nào, làm xong ngày nào.', 'No app to install. The page is about the exact piece in hand: its number, who made it, which workshop and village, and the day it was finished.') },
    { n: 'm-cau-chuyen', who: m, h: t('Đọc câu chuyện của món đồ', 'Read the story behind it'), p: t('Phần này chiếm nhiều chỗ nhất trang. Hoa văn nói điều gì, nguyên liệu lấy từ đâu, từng công đoạn ra sao, dùng và giữ thế nào.', 'This takes up most of the page. What the pattern means, where the materials come from, each step of the work, how to use and care for it.') },
    { n: 'm-dung-ten', who: m, h: t('Nhập mã trong hộp để đứng tên', 'Enter the code in the box to own it'), p: t('Sáu ký tự giấu trong hộp, chỉ nhập một lần. Món đồ vào tủ đồ của người mua, từ đó mất hộp cũng không sao.', 'Six characters hidden in the box, entered once. The piece joins the buyer’s collection, and after that the box no longer matters.') },
    { n: 'm-hanh-trinh', who: t('Đời chủ sau', 'Next owner'), h: t('Tặng, để lại hay bán thì sang tên', 'Give it, pass it on or sell it'), p: t('Gửi một đường dẫn, người nhận bấm đồng ý. Hành trình ghi thêm một dòng, tên người làm vẫn còn nguyên.', 'Send a link and the next owner accepts. The journey gains one line, and the maker’s name stays where it was.') },
  ];
};
/** Một hộ chiếu có những gì, chú thích hai bên màn hình. */
export async function Anatomy() {
  const { t } = await getF();
  const L: [string, string, string][] = [
    ['qr', t('Riêng cho một chiếc', 'One piece, one passport'), t('Hai chiếc bình cùng mẫu vẫn có hai số khác nhau. Tem truy xuất thường gặp chỉ nói được tới lô hàng.', 'Two vases of the same design have two numbers. Ordinary traceability tags only go as far as the batch.')],
    ['user', t('Tên người làm', 'The maker’s name'), t('Ai vẽ, ai dệt, ai in. Kèm xưởng, làng nghề và ngày làm xong.', 'Who painted, wove or printed it, with the workshop, the village and the finishing date.')],
    ['shield', t('Khóa lại lúc cấp', 'Sealed when issued'), t('Sửa một chữ sau khi cấp thì hộ chiếu tự báo hồ sơ không còn nguyên vẹn.', 'Change a single word afterwards and the passport reports that the record was altered.')],
    ['camera', t('Từng công đoạn có ảnh', 'Each step with a photo'), t('Người mua thấy vì sao một món đồ mất ba ngày hay ba tuần mới xong.', 'Buyers see why a piece takes three days or three weeks.')],
    ['chat', t('Tiếng Việt và tiếng Anh', 'Vietnamese and English'), t('Trang mở theo ngôn ngữ trên máy của khách, đổi qua lại bằng một nút.', 'The page follows the visitor’s phone and switches with one button.')],
    ['box', t('Các đời chủ', 'Every owner so far'), t('Đứng tên, chứng minh khi bán lại, sang tên. Người ngoài chỉ thấy có bao nhiêu đời chủ, không thấy tên.', 'Claim it, prove it when reselling, hand it over. Others see how many owners there were, not who they are.')],
  ];
  const col = (a: number) => <ul>{L.slice(a, a + 3).map(([i, h, p]) => <li key={h}><span className="i"><Icon n={i} s={21} /></span><h3>{h}</h3><p>{p}</p></li>)}</ul>;
  return <div className="g-an">{col(0)}<Phone n="m-ho-chieu" alt={t('Một hộ chiếu trên điện thoại', 'A passport on a phone')} />{col(3)}</div>;
}
export async function Shots({ items }: { items: [string, string, string][] }) {
  return <ul className="g-sh">{items.map(([n, h, p]) => <li key={n}><Phone n={n} alt={h} /><h3>{h}</h3><p>{p}</p></li>)}</ul>;
}
/** Chuyện gì xảy ra khi có người chép tem. */
export async function Copies() {
  const { t } = await getF();
  return <Shots items={[
    ['m-nghi', t('Mã QR bị chụp lại', 'A QR code gets photographed'), t('Một mã xuất hiện ở nhiều nơi trong bảy ngày thì trang hiện cảnh báo vàng, xưởng nhận thông báo và thu hồi được mã.', 'When one code turns up in many places within seven days, the page shows a warning, the workshop is told and can recall the code.')],
    ['m-nfc-that', t('Chạm vào chip NFC', 'Someone taps the NFC chip'), t('Chip tự ký một chữ ký mới cho mỗi lần chạm. Máy chủ kiểm tra đúng thì trang báo xanh.', 'The chip signs every tap anew. The server checks the signature and the page turns green.')],
    ['m-nfc-chep', t('Chép đường dẫn đó gửi đi', 'They copy that link and send it on'), t('Mở lần thứ hai trên máy khác thì bị từ chối. Chép cả nghìn lần cũng không dùng được.', 'The second opening, on another phone, is refused. A thousand copies would be just as useless.')],
  ]} />;
}
export async function TagTable() {
  const { t } = await getF();
  const R: [string, string, string][] = [
    [t('Chi phí', 'Cost'), t('Xưởng tự in, đã nằm trong gói. CHẠM in sẵn loại vỡ khi bóc từ 1.500 đ.', 'Printed by the workshop, included in the plan. Tamper-evident tags from us start at VND 1,500.'), t('Từ 8.000 đ một chip, tính riêng.', 'From VND 8,000 a chip, charged separately.')],
    [t('Bị chép thì sao', 'If it is copied'), t('Chụp lại được. CHẠM đếm nơi quét, thấy lạ thì báo xưởng.', 'It can be photographed. We count where it is scanned and alert the workshop.'), t('Đường dẫn chép ra không dùng được, vì mỗi lần chạm một chữ ký khác.', 'A copied link does not work, because every tap has its own signature.')],
    [t('Hợp với', 'Best for'), t('Khăn, nón, chén bát, đồ mang ra chợ.', 'Scarves, hats, bowls, market goods.'), t('Bình lớn, tranh, đồ khảm, món làm quà có giá.', 'Large vases, paintings, inlay, valuable gifts.')],
  ];
  return <table className="g-tt"><thead><tr><td /><th scope="col"><Icon n="qr" s={20} />{t('Tem QR', 'QR tag')}</th><th scope="col"><Icon n="light" s={20} />{t('Tem NFC', 'NFC tag')}</th></tr></thead><tbody>{R.map((r) => <tr key={r[0]}><th scope="row">{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody></table>;
}
export async function WhoGains() {
  const { t } = await getF();
  const W: [string, string, string, string, string][] = [
    ['/mau/khay-2.jpg', t('Người mua', 'Buyers'), t('Biết mình đang cầm đồ của ai, đứng tên món đồ, và có giấy tờ khi tặng hay bán lại. Không mất tiền.', 'Know whose work they hold, own it by name, and have proof when they give or resell it. Free of charge.'), '/', t('Trang cho người mua', 'For buyers')],
    ['/mau/b-ve.jpg', t('Xưởng và nghệ nhân', 'Workshops and makers'), t('Tên đi theo món đồ tới tay người cuối. Khách tìm lại được để hỏi, đến thăm, đặt tiếp.', 'Their name travels with the piece to its last owner, who can find them to ask, visit or order again.'), '/xuong', t('Trang cho nhà bán', 'For workshops')],
    ['/that/non-cho.jpg', t('Làng nghề, hiệp hội', 'Villages and associations'), t('Mỗi làng một trang với chuyện nghề, đường đi, lịch hội và các xưởng trong làng. Ban quản lý có trang số liệu.', 'Each village has a page with its story, directions, festival dates and workshops. Village boards get a figures page.'), '/lang-nghe', t('Xem các làng nghề', 'See the villages')],
    ['/mau/bat-1.jpg', t('Cửa hàng, nhà nhập khẩu', 'Shops and importers'), t('Nội dung tiếng Anh sẵn cho từng món. Gói Export có tệp dữ liệu theo chuẩn mở để đưa vào hệ thống của họ.', 'English content ready for every piece. The Export plan adds an open-format data file for their own systems.'), '/xuong#gia', t('Xem gói Export', 'See the Export plan')],
  ];
  return <ul className="g-wg">{W.map(([im, h, p, to, l]) => <li key={h}><Link href={to}><img src={im} alt="" loading="lazy" /><h3>{h}</h3><p>{p}</p><span>{l}<Icon n="next" s={16} /></span></Link></li>)}</ul>;
}
export async function Villages() {
  const { t } = await getF(), vs = await db.select({ slug: villages.slug, name: villages.name }).from(villages);
  return <><Head h={t('Làng nghề là gốc của mọi câu chuyện', 'Every story starts in a village')}>{t('Quét một món đồ rồi đi tiếp được tới nơi làm ra nó. Mỗi làng có trang riêng: nghề có từ đâu, đi đường nào, nên tới hôm nào, gặp xưởng nào. Bấm vào một chấm trên bản đồ để xem.', 'Scan a piece, then follow it to where it was made. Each village has its own page: where the craft came from, how to get there, when to go and whom to meet. Choose a dot on the map.')}</Head>
    <VillageMap list={vs} /><div className="acts"><Link className="btn alt" href="/kham-pha/lich"><Icon n="clock" s={19} />{t('Lịch hội và phiên chợ', 'Festival and market dates')}</Link><Link className="btn alt" href="/kham-pha"><Icon n="grid" s={19} />{t('Đọc chuyện nghề', 'Read craft stories')}</Link></div></>;
}
/** Ba lần hội làng, giỗ tổ sắp tới, đã đổi sang ngày dương. */
export async function NextFeasts() {
  const { t, c, en } = await getF(), now = Date.now() - 864e5, y = new Date().getFullYear();
  const l = FEASTS.map((f) => ({ f, at: [y - 1, y, y + 1].map((n) => lunarToSolar(f.d, f.m, n)).find((d) => +d > now) })).filter((x): x is { f: (typeof FEASTS)[number]; at: Date } => !!x.at).sort((a, b) => +a.at - +b.at).slice(0, 3);
  return <ul className="g-fe">{l.map(({ f, at }) => <li key={f.name[0]}><Link href={`/lang-nghe/${f.v}`}><span className="d"><b>{at.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric' })}</b>{at.toLocaleDateString(en ? 'en-GB' : 'vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', month: 'long', year: 'numeric' })}</span><span className="x"><b>{c(...f.name)}</b><span>{c(...f.say)}</span></span></Link></li>)}</ul>;
}
/** Ba việc của người đang giữ món đồ. */
export const owning = (t: TT): [string, string, string][] => [
  ['m-dung-ten', t('Đứng tên', 'Your name on it'), t('Nhập mã trong hộp một lần. Món đồ vào tủ đồ, từ đó không cần giữ hộp nữa.', 'Enter the code from the box once. The piece joins your collection and you no longer need the box.')],
  ['m-ma-chu', t('Chứng minh khi bán lại', 'Prove it when reselling'), t('Mở mã xác nhận chủ, có hạn mười phút. Người mua quét là biết bạn đang đứng tên.', 'Show an owner code that lasts ten minutes. The buyer scans it and sees the piece is in your name.')],
  ['m-sang-ten', t('Tặng hoặc sang tên', 'Give it or hand it over'), t('Gửi một đường dẫn kèm lời nhắn. Người nhận bấm đồng ý là xong.', 'Send a link with a note. The other person accepts and it is done.')],
];
const TEAM: { n: string; r: [string, string]; s: [string, string] }[] = [
  { n: 'Nguyễn Khánh Linh', r: ['Trưởng nhóm, CMO và CPO', 'Team lead, CMO and CPO'], s: ['Kinh tế đối ngoại, Đại học Ngoại thương', 'External Economics, Foreign Trade University'] },
  { n: 'Lê Vũ Như Hảo', r: ['CEO', 'CEO'], s: ['Sư phạm tiếng Anh, Đại học Ngoại ngữ, ĐHQGHN', 'English Education, University of Languages and International Studies, VNU Hanoi'] },
  { n: 'Vũ Ngọc Mạnh Cường', r: ['CTO', 'CTO'], s: ['Thương mại điện tử, Đại học Kinh tế Quốc dân', 'E-commerce, National Economics University'] },
  { n: 'Nguyễn Cẩm Phúc', r: ['CFO', 'CFO'], s: ['Quản trị kinh doanh, Đại học Kyung Hee', 'Business Administration, Kyung Hee University'] },
];
export async function Team() {
  const { c } = await getF();
  return <ul className="g-tm">{TEAM.map((p) => <li key={p.n}><i aria-hidden="true">{p.n.split(' ').at(-1)![0]}</i><div><h3>{p.n}</h3><b>{c(...p.r)}</b><p>{c(...p.s)}</p></div></li>)}</ul>;
}
/** Kế hoạch ba năm: ba biểu đồ nhỏ, mỗi biểu đồ một thang riêng vì đơn vị khác nhau. */
export async function Plan3() {
  const { t, num } = await getF(), Y = [2027, 2028, 2029];
  const D: [string, string, number[]][] = [[t('Cơ sở trả phí', 'Paying workshops'), t('cơ sở', 'workshops'), [60, 350, 1100]], [t('Doanh thu', 'Revenue'), t('triệu đồng', 'VND million'), [634.5, 2600, 6800]], [t('Lợi nhuận trước thuế', 'Profit before tax'), t('triệu đồng', 'VND million'), [19.5, 420, 1900]]];
  return <div className="g-p3">{D.map(([h, u, v]) => { const max = Math.max(...v); return <figure key={h}><figcaption><b>{h}</b><span>{u}</span></figcaption><ol>{v.map((n, i) => <li key={i} title={`${Y[i]}: ${num(n)} ${u}`}><b>{num(n)}</b><i style={{ height: `${Math.max(1.5, (n / max) * 100)}px` }} /><span>{Y[i]}</span></li>)}</ol></figure>; })}</div>;
}
