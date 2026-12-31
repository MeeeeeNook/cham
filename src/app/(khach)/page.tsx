import Link from 'next/link';
import { after } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import '../gioi.css';
import { Head, NextFeasts } from '@/components/gioi';
import { Icon } from '@/components/icon';
import { hasDemo } from '@/components/site';
import { Photo, PostCard, ProductCard, productHref, ShopCard } from '@/components/ui';
import { Phone, Walk, type WalkStep } from '@/components/walk';
import { db, posts, products, villages, workshops } from '@/db';
import { getF, getLang } from '@/lib/lang';
import { byCraft, countBy, postWith, published, shopsQuery, shown } from '@/lib/shop';
import { nhip } from '@/lib/nhip';
export async function generateMetadata() {
  const en = (await getLang()) === 'en';
  return { title: { absolute: en ? 'CHẠM – Vietnamese handicrafts and the people who make them' : 'CHẠM – Đồ thủ công Việt Nam và người làm ra chúng' }, description: en ? 'Scan the tag on a Vietnamese handmade piece to see who made it, where and how.' : 'Quét tem trên món đồ thủ công để biết ai làm, ở đâu, bằng gì và có đúng là hàng thật không.' };
}
export default async function Home() {
  after(() => nhip().catch((e) => console.error('[nhịp]', e.message)));
  const { t, c, craftName } = await getF(), demo = await hasDemo();
  const [items, shops, ks, ns, art, vs] = await Promise.all([
    db.query.products.findMany({ where: shown(), orderBy: desc(products.createdAt), limit: 40, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: { columns: { name: true, province: true } } } }),
    shopsQuery(3), byCraft(), countBy(),
    db.query.posts.findMany({ where: published, orderBy: [desc(posts.featured), desc(posts.publishedAt)], limit: 7, with: postWith }),
    db.query.villages.findMany({ orderBy: villages.name, with: { workshops: { where: eq(workshops.status, 'approved'), columns: { id: true, coverId: true } } } }),
  ]);
  // Xen kẽ các xưởng để hàng đầu không toàn đồ của một nhà.
  const by = new Map<string, typeof items>(); for (const p of items) by.set(p.workshopId, [...(by.get(p.workshopId) ?? []), p]);
  const mix = Array.from({ length: 12 }, (_, i) => [...by.values()].flatMap((l) => l[i] ?? [])).flat(), on = vs.filter((v) => v.workshops.length).slice(0, 5), [first, ...rest] = art;
  const scan: WalkStep[] = [
    { n: 'm-ho-chieu', h: t('Ai làm ra món này', 'Who made this'), p: t('Tên người làm, xưởng, làng nghề, ngày làm xong và số thứ tự của đúng chiếc bạn đang cầm.', 'The maker, workshop, village, finishing date and serial number of the exact piece in your hand.') },
    { n: 'm-cau-chuyen', h: t('Câu chuyện đằng sau', 'The story behind it'), p: t('Hình vẽ kể gì, ngày xưa người ta dùng vào dịp nào. Do chính xưởng viết, có bản tiếng Anh.', 'What the picture says and when people used it. Written by the workshop, with an English version.') },
    { n: 'm-cach-lam', h: t('Làm mất bao nhiêu công', 'How much work it took'), p: t('Từng công đoạn từ nguyên liệu tới lúc xong. Dưới đó là kích thước và cách giữ cho bền.', 'Each step from raw material to finished piece, then its size and how to look after it.') },
    { n: 'm-dung-ten', h: t('Đứng tên món đồ', 'Put it in your name'), p: t('Nhập một lần mã giấu trong hộp. Như sổ đỏ của một món đồ thủ công, sau đó vứt hộp cũng không sao.', 'Enter the code from the box once. Think of it as a title deed. After that you can throw the box away.') },
    { n: 'm-ma-chu', h: t('Chứng minh khi bán lại', 'Prove it when you resell'), p: t('Mở mã xác nhận chủ trên máy bạn. Người mua quét là biết bạn đang đứng tên.', 'Show your proof of ownership. The buyer scans it and sees the piece is in your name.') },
    { n: 'm-sang-ten', h: t('Tặng, để lại, sang tên', 'Give it, pass it down'), p: t('Gửi một đường dẫn kèm lời nhắn. Người nhận bấm đồng ý, hành trình món đồ ghi thêm một đời chủ.', 'Send a link with a note. When they accept, the journey gains one more owner.') },
  ];
  return <main>
    <section className="wrap hh"><div className="stack" style={{ gap: 16 }}><h1 className="disp">{t('Món này ai làm?', 'Who made this?')}</h1><p className="lead">{t('Mỗi món đồ trên CHẠM có một hộ chiếu riêng: tên người làm, làng nghề, chất liệu, từng công đoạn và người đang giữ nó.', 'Every piece on CHẠM has its own passport: the maker, the village, the materials, each step of the work, and who owns it now.')}</p>
      <div className="acts"><Link className="btn" href="/quet"><Icon n="scan" s={20} />{t('Quét tem', 'Scan a tag')}</Link><Link className="btn alt" href="/nhan-dien"><Icon n="camera" s={20} />{t('Chụp ảnh nhận diện', 'Identify by photo')}</Link></div>
      {demo && <p className="small muted">{t('Không có món nào trong tay? ', 'Nothing at hand? ')}<Link className="link" href="/tem-mau">{t('Lấy tem để quét thử', 'Try one of our tags')}</Link></p>}</div>
      <div className="g-pk">{[0, 2].map((k) => <div className="c" key={k} style={k ? { order: 1 } : undefined}>{mix.slice(k, k + 2).map((p) => <Link key={p.id} href={productHref(p)}><Photo id={p.images[0]?.imageId} craft={p.craft} alt="" eager /><span>{c(p.name, p.nameEn)}</span></Link>)}</div>)}<Phone n="m-ho-chieu" eager alt={t('Hộ chiếu của một món đồ', 'The passport of a piece')} /></div></section>
    <section className="g-s alt"><div className="wrap"><Head h={t('Quét một cái là thấy gì', 'What one scan shows you')}>{t('Không phải cài ứng dụng, không mất tiền. Xem thì không cần tài khoản.', 'No app, no cost, and no account needed to look.')}</Head><Walk items={scan} label={t('Sáu màn hình sau khi quét', 'Six screens after a scan')} />
      <div className="acts" style={{ marginTop: 26 }}><Link className="btn" href="/tu-do">{t('Mở tủ đồ', 'Open my collection')}</Link><Link className="btn alt" href="/huong-dan#mua-lai">{t('Mua lại an toàn', 'Buying second-hand')}</Link></div></div></section>
    {ks.length > 1 && <section className="sec"><div className="wrap"><nav className="cats" aria-label={t('Theo nghề', 'By craft')}>{ks.slice(0, 6).map((k) => <Link key={k.k} href={`/san-pham?nghe=${k.k}`}><span className="im"><Photo id={k.img} craft={k.k} alt="" /></span>{craftName(k.k)}</Link>)}</nav></div></section>}
    {mix.length > 3 && <section className="sec"><div className="wrap"><div className="sh"><h2>{t('Món mới lên kệ', 'New pieces')}</h2><Link href="/san-pham">{t('Xem tất cả', 'See all')}</Link></div><div className="pgrid">{mix.slice(3, 11).map((p) => <ProductCard key={p.id} p={p} />)}</div></div></section>}
    <section className="sec alt"><div className="wrap"><div className="sh"><h2>{t('Ba cách hỏi một món đồ', 'Three ways to ask')}</h2></div><div className="ways">
      <div><span className="i"><Icon n="scan" s={21} /></span><h3>{t('Quét mã QR', 'Scan the QR code')}</h3><p>{t('Mở camera, hướng vào mã trên tem. Trang của đúng món đó hiện ra.', 'Point your camera at the code. The page of that exact piece opens.')}</p><Link className="btn alt" href="/quet">{t('Mở máy quét', 'Open the scanner')}</Link></div>
      <div><span className="i"><Icon n="light" s={21} /></span><h3>{t('Chạm tem NFC', 'Tap the NFC tag')}</h3><p>{t('Áp lưng điện thoại vào tem. Chip ký một mã mới cho mỗi lần chạm, nên chép lại đường dẫn cũng vô ích.', 'Touch your phone to the tag. The chip signs a new code for every tap, so a copied link does not work.')}</p><Link className="btn alt" href={demo ? '/tem-mau#nfc' : '/hoi-dap'}>{demo ? t('Chạm thử', 'Try a tap') : t('Tìm hiểu thêm', 'Learn more')}</Link></div>
      <div><span className="i"><Icon n="camera" s={21} /></span><h3>{t('Chụp ảnh khi không có tem', 'No tag? Take a photo')}</h3><p>{t('AI đoán món đồ thuộc nghề nào, dẫn bạn tới món tương tự và gợi ý câu nên hỏi người bán.', 'The AI guesses the craft, shows similar pieces and suggests what to ask the seller.')}</p><Link className="btn alt" href="/nhan-dien">{t('Chụp hoặc chọn ảnh', 'Take or choose a photo')}</Link></div></div></div></section>
    {shops.length > 0 && <section className="sec"><div className="wrap"><div className="sh"><h2>{t('Gặp các nhà bán', 'Meet the workshops')}</h2><Link href="/nha-ban">{t(`Cả ${ns.size} nhà bán`, `All ${ns.size} workshops`)}</Link></div><div className="sgrid">{shops.map((w) => <ShopCard key={w.id} w={w} n={ns.get(w.id)} />)}</div></div></section>}
    {first && <section className="sec"><div className="wrap"><div className="sh"><h2>{t('Đọc và khám phá', 'Read and explore')}</h2><Link href="/kham-pha">{t('Vào trang Khám phá', 'Go to Explore')}</Link></div><div className="khub"><PostCard p={first} look="big" /><div className="stack" style={{ gap: 18, alignContent: 'start' }}>{rest.slice(0, 4).map((p) => <PostCard key={p.id} p={p} look="row1" />)}</div></div></div></section>}
    <section className="sec alt"><div className="wrap"><div className="sh"><div><h2>{t('Về làng dịp nào', 'When to visit a village')}</h2><p>{t('Hội làng tính theo âm lịch, ngày dưới đây đã đổi sẵn.', 'Village festivals follow the lunar calendar. These dates are converted for you.')}</p></div><Link href="/kham-pha/lich">{t('Cả lịch', 'Full calendar')}</Link></div><NextFeasts /></div></section>
    {on.length > 0 && <section className="sec"><div className="wrap"><div className="sh"><h2>{t('Đi theo làng nghề', 'By craft village')}</h2><Link href="/lang-nghe">{t(`Cả ${vs.length} làng`, `All ${vs.length} villages`)}</Link></div><div className="pgrid five">{on.map((v) => <Link key={v.id} className="pc" href={`/lang-nghe/${v.slug}`}><span className="im" style={{ aspectRatio: '4/3' }}><Photo id={v.workshops.find((w) => w.coverId)?.coverId} craft={v.craft} alt="" /></span><h3>{v.name}</h3><span className="m">{craftName(v.craft)}, {v.province}</span></Link>)}</div></div></section>}
    <section className="sec"><div className="wrap"><div className="band"><div className="im" style={{ backgroundImage: 'url(/web/tho-gom.jpg)' }} /><div className="tx"><h2>{t('Bạn làm nghề thủ công?', 'Do you make crafts?')}</h2><p>{t('Mở trang riêng cho xưởng, đăng sản phẩm bằng hai thứ tiếng và in tem. 10 món đầu miễn phí.', 'Open a page for your workshop, list your pieces in two languages and print tags. The first 10 are free.')}</p><Link className="btn" href="/xuong">{t('Xem trang cho nhà bán', 'See how it works')}</Link></div></div></div></section>
  </main>;
}
