import Link from 'next/link';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import '@/app/(web)/web.css';
import { logout } from '@/actions/account';
import { ActButton } from '@/components/client';
import { Icon, Seal, Weave } from '@/components/icon';
import { LangProvider } from '@/components/lang';
import { PlanCalc } from '@/components/plan-calc';
import { TagMaker } from '@/components/tag-maker';
import { Qr, statusKind } from '@/components/ui';
import { WebFoot, WebTop } from '@/components/web';
import { db, members, workshops } from '@/db';
import { getUser } from '@/lib/auth';
import { WORKSHOP_STATUS } from '@/lib/format';
import { one, type SP } from '@/lib/query';

export const metadata = { title: { absolute: 'CHẠM cho chủ cơ sở' }, description: 'Tem QR và NFC cho hàng thủ công. Chụp ảnh, kể vài câu, in tem. 10 món đầu miễn phí.' };
/** Chưa có cơ sở thì đây là trang giới thiệu. Có rồi thì vào thẳng bảng điều khiển. */
export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await getUser();
  const ws = u ? await db.select({ slug: workshops.slug, name: workshops.name, status: workshops.status, role: members.role }).from(members).innerJoin(workshops, eq(workshops.id, members.workshopId)).where(eq(members.userId, u.id)) : [];
  if (ws.length === 1 && !one((await searchParams).ds)) redirect(`/xuong/${ws[0].slug}`);
  if (ws.length) return <LangProvider lang="vi"><main className="page bare" lang="vi"><div className="row" style={{ padding: 'calc(var(--sat) + 12px) 0 14px' }}><Link href="/xuong" className="logo grow"><Seal />CHẠM</Link><Link className="btn alt sm" href="/kham-pha">Mở ứng dụng</Link></div>
    <div className="stack l"><section className="stack"><h1>Chọn cơ sở</h1><div className="list">{ws.map((w) => <Link key={w.slug} href={`/xuong/${w.slug}`}><span style={{ color: 'var(--cham)' }}><Icon n="store" /></span><span className="grow"><b className="b">{w.name}</b><span className="small muted" style={{ display: 'block' }}>{w.role === 'owner' ? 'Chủ cơ sở' : 'Thành viên'}</span></span><span className={`tag ${statusKind(w.status)}`}>{WORKSHOP_STATUS[w.status]}</span></Link>)}</div><Link className="btn alt" href="/xuong/mo">Mở cơ sở khác</Link></section>
      <div className="stack s" style={{ justifyItems: 'center' }}><p className="small muted">Đang đăng nhập: {u!.name}</p><ActButton action={logout} hidden={{}} className="btn alt sm">Đăng xuất</ActButton></div></div></main></LangProvider>;
  const faq: [string, string][] = [
    ['Tôi không rành điện thoại thì sao?', 'Anh chị chụp ảnh và nói, máy tự ghi thành chữ. Có thể mời con cháu vào làm cùng, họ nhập sản phẩm và in tem được nhưng không đổi được tài khoản ngân hàng của xưởng.'],
    ['Hàng tôi bán ngoài chợ, bán trên Shopee có dán được không?', 'Được. Tem đi theo món đồ, bán ở đâu cũng quét được. CHẠM không can thiệp vào việc bán hàng của xưởng.'],
    ['Tem QR bị người ta chụp lại dán lên hàng nhái thì sao?', 'Tem QR có thể bị chụp, nên khi một mã bị quét ở quá nhiều nơi, CHẠM báo cho xưởng để thu hồi mã đó. Món giá cao nên dùng tem NFC, loại này không chép được.'],
    ['Hết hạn gói thì tem đã dán có mất không?', 'Không. Hộ chiếu đã cấp vẫn mở được. Hết hạn chỉ là chưa cấp thêm tem mới.'],
    ['Có bắt buộc phải làm theo quy định không?', 'Nghị định 372/2026 về truy xuất nguồn gốc có hiệu lực từ 01/01/2027, bắt buộc với nhóm hàng rủi ro cao. Phần lớn đồ thủ công chưa bị buộc ngay. Xưởng bán sang châu Âu nên chuẩn bị sớm, vì EU đang soạn quy định hộ chiếu sản phẩm cho hàng dệt và nội thất.'],
    ['CHẠM có thu thêm khoản nào không?', 'Tem QR tự in thì không. Muốn CHẠM in sẵn loại vỡ khi bóc thì từ 1.500 đ một tem, chip NFC từ 8.000 đ. CHẠM không thu phần trăm trên tiền bán hàng.'],
  ];  const go = u ? '/xuong/mo' : '/dang-ky?tiep=/xuong/mo';
  return <LangProvider lang="vi"><div className="w x" lang="vi">
    <div className="dark x-hero"><Weave id="x1" /><WebTop at="xuong" /><div className="w-in g"><div className="left"><h1>Dán tem lên, khách biết ngay hàng của xưởng mình</h1><p className="lead">Mỗi món một tem riêng. Khách đưa điện thoại vào là thấy tên xưởng, người làm và cách làm.</p>
      <div className="w-acts"><Link className="btn" href={go}>Đăng ký, 10 món đầu miễn phí</Link><a className="btn ghost" href="#gia">Tính giá</a></div></div><TagMaker qr={<Qr text="https://cham-beta-steel.vercel.app/kham-pha" size={92} label="" />} /></div></div><main>
    <section className="sec white"><div className="w-in"><h2>Từ xưởng tới tay khách, bốn việc</h2><ol className="four">
      <li><h3>Chụp ảnh, kể vài câu</h3><p>Món này làm bằng gì, làm thế nào, ai làm. Ngại gõ thì bấm micro rồi nói.</p></li>
      <li><h3>CHẠM xem lại và dịch</h3><p>Chúng tôi gọi xác minh xưởng, đọc lại nội dung, làm thêm bản tiếng Anh.</p></li>
      <li><h3>Chọn số lượng, in tem</h3><p>Làm 20 chiếc bình thì ra 20 mã khác nhau, xếp sẵn trên khổ A4.</p></li>
      <li><h3>Dán lên rồi bán như mọi khi</h3><p>Ở chợ, ở cửa hàng hay trên mạng đều được.</p></li></ol></div></section>
    <section className="sec board"><div className="w-in"><div className="bh"><h2>Bán rồi vẫn biết hàng mình đi đâu</h2><p>Mở máy tính là thấy hôm nay có bao nhiêu người quét tem, ở tỉnh nào, món nào được hỏi nhiều. Trên điện thoại cũng xem được.</p></div><img className="shotpc" src="/web/bang-dieu-khien.jpg" width={1600} height={1000} loading="lazy" alt="Bảng điều khiển của xưởng: lượt quét theo ngày, nơi khách quét, danh sách sản phẩm" />
      <dl className="three"><div><dt>Được báo khi tem bị chép</dt><dd>Một mã mà quét ở bốn năm nơi trong một tuần là có chuyện. Xưởng khóa mã đó, ai quét sau sẽ thấy cảnh báo.</dd></div><div><dt>Khách nước ngoài tự đọc được</dt><dd>Họ quét tem là thấy bản tiếng Anh, khỏi phải đứng giải thích.</dd></div><div><dt>Tên người làm được giữ lại</dt><dd>Món đồ tặng qua tay mấy người, hộ chiếu vẫn ghi ai làm ra nó.</dd></div></dl></div></section>
    <section className="sec white" id="gia"><div className="w-in"><h2>Tính thử cho xưởng mình</h2><PlanCalc /></div></section>
    <section className="sec"><div className="w-in"><h2>Anh chị hay hỏi</h2><div className="faqw">{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></div></section>
    <section className="dark"><Weave id="x2" /><div className="sec w-in"><h2>Làm thử 10 món trước đã</h2><p className="lead">Dán lên, đưa khách quét, thấy được việc rồi hẵng tính chuyện trả tiền.</p><div className="w-acts"><Link className="btn wh" href={go}>Đăng ký cơ sở</Link></div></div></section>
  </main><WebFoot /></div></LangProvider>;
}
