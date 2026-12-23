import Link from 'next/link';
import { Weave } from '@/components/icon';
import { LangProvider } from '@/components/lang';
import { PlanCalc } from '@/components/plan-calc';
import { WebFoot, WebTop } from '@/components/web';
export const metadata = { title: { absolute: 'CHẠM cho chủ cơ sở – Dán tem lên, khách biết hàng của xưởng mình' }, description: 'Tem QR và NFC cho hàng thủ công. Chụp ảnh, kể vài câu, in tem ngay từ điện thoại. 10 món đầu miễn phí.' };
/** Viết cho chủ xưởng: việc phải làm, cái nhận được, giá. Không nói chuyện cuộc thi hay số liệu thị trường. */
export default function Page() {
  const faq: [string, string][] = [
    ['Tôi không rành điện thoại thì sao?', 'Anh chị chụp ảnh và nói, máy tự ghi thành chữ. Có thể mời con cháu vào làm cùng, họ nhập sản phẩm và in tem được nhưng không đổi được tài khoản ngân hàng của xưởng.'],
    ['Hàng tôi bán ngoài chợ, bán trên Shopee có dán được không?', 'Được. Tem đi theo món đồ, bán ở đâu cũng quét được. Anh chị không phải bán qua CHẠM.'],
    ['Tem QR bị người ta chụp lại dán lên hàng nhái thì sao?', 'Tem QR có thể bị chụp, nên khi một mã bị quét ở quá nhiều nơi, CHẠM báo cho xưởng để thu hồi mã đó. Món giá cao nên dùng tem NFC, loại này không chép được.'],
    ['Hết hạn gói thì tem đã dán có mất không?', 'Không. Hộ chiếu đã cấp vẫn mở được. Hết hạn chỉ là chưa cấp thêm tem mới.'],
    ['Có bắt buộc phải làm theo quy định không?', 'Nghị định 372/2026 về truy xuất nguồn gốc có hiệu lực từ 01/01/2027, bắt buộc với nhóm hàng rủi ro cao. Phần lớn đồ thủ công chưa bị buộc ngay. Xưởng bán sang châu Âu nên chuẩn bị sớm, vì EU đang soạn quy định hộ chiếu sản phẩm cho hàng dệt và nội thất.'],
    ['CHẠM có thu thêm khoản nào không?', 'Tem QR tự in thì không. Muốn CHẠM in sẵn loại vỡ khi bóc thì từ 1.500 đ một tem, chip NFC từ 8.000 đ. Nếu anh chị chọn nhận đơn đặt mua qua CHẠM, phí là 8% trên đơn đã giao xong. Không bật thì không có khoản này.'],
  ];
  return <LangProvider lang="vi"><div className="w x" lang="vi">
    <div className="dark x-hero"><Weave id="x1" /><WebTop at="xuong" /><div className="w-in g"><div className="left"><h1>Dán tem lên, khách biết ngay hàng của xưởng mình</h1><p className="lead">Mỗi món một tem riêng. Khách đưa điện thoại vào là thấy tên xưởng, người làm và cách làm.</p>
      <div className="w-acts"><Link className="btn" href="/dang-ky?tiep=/xuong/mo">Đăng ký, 10 món đầu miễn phí</Link><a className="btn ghost" href="#gia">Xem giá</a></div></div><img className="sheetpic" src="/web/tem.jpg" width={1400} height={885} alt="Tờ tem QR in trên giấy A4, mỗi tem ghi tên món, số thứ tự và tên xưởng" /></div></div><main>
    <section className="sec white"><div className="w-in does"><div><h2>Làm được ngay trên điện thoại</h2><ol>
      <li><h3>Chụp ảnh, kể vài câu</h3><p>Món này làm bằng gì, làm thế nào, ai làm. Ngại gõ thì bấm micro rồi nói.</p></li>
      <li><h3>CHẠM xem lại và dịch</h3><p>Chúng tôi gọi xác minh xưởng, đọc lại nội dung, làm thêm bản tiếng Anh cho khách nước ngoài.</p></li>
      <li><h3>Chọn số lượng, in tem</h3><p>Làm 20 chiếc bình thì ra 20 mã khác nhau, xếp sẵn trên khổ A4. In ở nhà hoặc gửi ra tiệm.</p></li>
      <li><h3>Dán lên rồi bán như mọi khi</h3><p>Bán ở chợ, ở cửa hàng hay trên mạng đều được.</p></li></ol></div><img className="phonepic" src="/web/them-san-pham.jpg" width={720} height={1226} loading="lazy" alt="Màn hình thêm sản phẩm trên điện thoại" /></div></section>
    <section className="sec"><div className="w-in does flip"><img className="phonepic" src="/web/thong-ke.jpg" width={720} height={1226} loading="lazy" alt="Màn hình thống kê lượt quét tem" /><div><h2>Bán rồi vẫn biết hàng mình đi đâu</h2><dl>
      <div><dt>Thấy khách quét ở tỉnh nào, nước nào</dt><dd>Món nào được hỏi nhiều, nơi nào có khách, xưởng xem được từng ngày.</dd></div>
      <div><dt>Được báo khi tem bị chép</dt><dd>Một mã mà quét ở bốn năm nơi trong một tuần là có chuyện. Xưởng khóa mã đó, ai quét sau sẽ thấy cảnh báo.</dd></div>
      <div><dt>Khách nước ngoài tự đọc được</dt><dd>Họ quét tem là thấy bản tiếng Anh, khỏi phải đứng giải thích.</dd></div>
      <div><dt>Tên người làm được giữ lại</dt><dd>Món đồ tặng qua tay mấy người, hộ chiếu vẫn ghi ai làm ra nó.</dd></div></dl></div></div></section>
    <section className="sec white" id="gia"><div className="w-in"><h2>Tính thử cho xưởng mình</h2><PlanCalc /></div></section>
    <section className="sec"><div className="w-in"><h2>Anh chị hay hỏi</h2><div className="faqw">{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></div></section>
    <section className="dark"><Weave id="x2" /><div className="sec w-in"><h2>Làm thử 10 món trước đã</h2><p className="lead">Dán lên, đưa khách quét, thấy được việc rồi hẵng tính chuyện trả tiền.</p><div className="w-acts"><Link className="btn" style={{ background: '#fff', color: 'var(--cham)' }} href="/dang-ky?tiep=/xuong/mo">Đăng ký cơ sở</Link></div></div></section>
  </main><WebFoot /></div></LangProvider>;
}
