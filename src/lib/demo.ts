import 'server-only';
import { randomBytes } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { artisans, db, images, members, nfcTags, orderItems, orders, passports, productImages, products, reviews, scans, subscriptions, users, villages, workshops } from '@/db';
import { artSvg } from './art';
import { PLANS, today } from './format';
import { issueBatch } from './passport';
import { hashPassword } from './password';
import { attachTag } from './tag';
import { code, Oops, slugify } from './util';

const V: [string, string, string, string][] = [
  ['Bát Tràng', 'Hà Nội', 'gom', 'Làng gốm bên sông Hồng, nổi tiếng với gốm men lam, men rạn và đồ thờ.'],
  ['Phù Lãng', 'Bắc Ninh', 'gom', 'Gốm men da lươn, dáng chắc, thường nung bằng củi.'],
  ['Chu Đậu', 'Hải Phòng', 'gom', 'Dòng gốm cổ có hoa văn vẽ tay, từng được bán ra nhiều nước.'],
  ['Thanh Hà', 'Đà Nẵng', 'gom', 'Làng gốm đất nung bên sông Thu Bồn, gần phố cổ Hội An.'],
  ['Bàu Trúc', 'Khánh Hòa', 'gom', 'Gốm Chăm nặn tay không dùng bàn xoay, nung lộ thiên.'],
  ['Vạn Phúc', 'Hà Nội', 'lua', 'Làng lụa Hà Đông, được biết đến với lụa vân.'],
  ['Nha Xá', 'Ninh Bình', 'lua', 'Làng dệt lụa, đũi bên sông Hồng.'],
  ['Tân Châu', 'An Giang', 'lua', 'Quê của lãnh Mỹ A, lụa đen nhuộm từ trái mặc nưa.'],
  ['Mỹ Nghiệp', 'Khánh Hòa', 'det', 'Làng dệt thổ cẩm của người Chăm.'],
  ['Lùng Tám', 'Tuyên Quang', 'det', 'Vải lanh của người Mông, nhuộm chàm và vẽ sáp ong.'],
  ['Phú Vinh', 'Hà Nội', 'may', 'Làng mây tre đan với nhiều kiểu đan khó.'],
  ['Kim Sơn', 'Ninh Bình', 'may', 'Vùng dệt chiếu và đan đồ cói ven biển.'],
  ['Hạ Thái', 'Hà Nội', 'sonmai', 'Làng sơn mài với kỹ thuật cẩn vỏ trứng, vẽ nhiều lớp.'],
  ['Kim Bồng', 'Đà Nẵng', 'go', 'Làng mộc ở Hội An, làm nhà, đóng ghe và chạm khắc.'],
  ['Đồng Kỵ', 'Bắc Ninh', 'go', 'Làng đồ gỗ mỹ nghệ, mạnh về khảm và chạm.'],
  ['Chuông', 'Hà Nội', 'non', 'Làng nón lá có phiên chợ nón truyền thống.'],
  ['Đông Hồ', 'Bắc Ninh', 'giay', 'Tranh dân gian in khắc gỗ trên giấy điệp.'],
  ['Sình', 'Huế', 'giay', 'Tranh giấy in mộc bản, gắn với tín ngưỡng dân gian xứ Huế.'],
  ['Đại Bái', 'Bắc Ninh', 'kimloai', 'Làng gò và đúc đồng lâu đời.'],
  ['Phước Kiều', 'Đà Nẵng', 'kimloai', 'Làng đúc đồng, nổi tiếng với cồng chiêng.'],
  ['Non Nước', 'Đà Nẵng', 'da', 'Làng đá mỹ nghệ dưới chân Ngũ Hành Sơn.'],
  ['Quất Động', 'Hà Nội', 'theu', 'Làng thêu tay của vùng Thường Tín.'],
];
export async function seedVillages() {
  return (await db.insert(villages).values(V.map(([name, province, craft, about]) => ({ slug: slugify(name), name, province, craft, about }))).onConflictDoNothing().returning({ id: villages.id })).length;
}
type P = { name: string; nameEn: string; craft: string; price: number; stock: number; summary: string; summaryEn: string; story: string; materials: string; technique: string; dimensions: string; weight: string; care: string; makingDays: number; steps: { title: string; detail: string }[] };
const DEMO: { name: string; village: string; craft: string; address: string; about: string; artisan: { name: string; title: string; birthYear: number; bio: string }; products: P[] }[] = [
  { name: 'Gốm Bến Lam', village: 'bat-trang', craft: 'gom', address: 'Xóm 3, Bát Tràng', about: 'Xưởng gia đình làm gốm men lam. Đất lọc tại xưởng, hoa văn vẽ tay từng chiếc.', artisan: { name: 'Nguyễn Văn Thổ', title: 'Thợ vẽ men lam', birthYear: 1962, bio: 'Học vẽ men từ năm 15 tuổi. Ông chuyên hoa sen và sóng nước.' },
    products: [
      { name: 'Bình gốm men lam vẽ sen', nameEn: 'Blue-glazed vase with lotus', craft: 'gom', price: 680000, stock: 12, summary: 'Bình cắm hoa cao 28 cm, sen vẽ tay dưới men.', summaryEn: 'A 28 cm flower vase with hand-painted lotus under the glaze.', story: 'Bình được chuốt trên bàn xoay rồi phơi trong bóng râm. Khi đất vừa khô mặt, người thợ vẽ sen bằng bút lông với màu cô-ban, xong mới phủ men.\n\nVì vẽ tay nên không có hai bông sen giống hệt nhau. Nét đậm nhạt là do lượng nước trong bút.', materials: 'Đất sét trắng, men tro, oxit cô-ban', technique: 'Chuốt bàn xoay, vẽ dưới men', dimensions: 'Cao 28 cm, đường kính 16 cm', weight: '1,4 kg', care: 'Rửa bằng nước ấm, lau khô. Tránh va đập ở miệng bình.', makingDays: 18, steps: [{ title: 'Lọc đất', detail: 'Ngâm và lọc nhiều lần để bỏ sạn.' }, { title: 'Chuốt dáng', detail: 'Lên dáng trên bàn xoay, phơi trong bóng râm.' }, { title: 'Vẽ men lam', detail: 'Vẽ tay bằng bút lông.' }, { title: 'Nung', detail: 'Nung khoảng một ngày đêm rồi để nguội trong lò.' }] },
      { name: 'Bộ ấm trà men lam', nameEn: 'Blue-glazed tea set', craft: 'gom', price: 950000, stock: 6, summary: 'Một ấm, sáu chén, vẽ sóng nước.', summaryEn: 'One pot and six cups painted with waves.', story: 'Ấm rót gọn, nắp khít. Chén vừa tay, thành mỏng để giữ hương trà.', materials: 'Đất sét trắng, men tro', technique: 'Rót khuôn, sửa tay, vẽ dưới men', dimensions: 'Ấm 450 ml, chén 60 ml', weight: '1,1 kg', care: 'Tráng nước nóng trước khi pha. Không dùng lò vi sóng.', makingDays: 21, steps: [] },
    ] },
  { name: 'Lụa Sông Nhuệ', village: 'van-phuc', craft: 'lua', address: 'Ngõ dệt, Vạn Phúc', about: 'Dệt lụa tơ tằm khổ hẹp, nhuộm màu tự nhiên theo mẻ nhỏ.', artisan: { name: 'Trần Thị Tơ', title: 'Thợ dệt', birthYear: 1970, bio: 'Bà đứng khung dệt hơn ba mươi năm.' },
    products: [{ name: 'Khăn lụa vân hoa cúc', nameEn: 'Silk scarf with chrysanthemum weave', craft: 'lua', price: 420000, stock: 20, summary: 'Khăn tơ tằm, hoa cúc dệt chìm trên nền trơn.', summaryEn: 'Mulberry silk scarf with a subtle woven chrysanthemum.', story: 'Hoa văn nằm ngay trong sợi dệt, không in. Nghiêng khăn dưới nắng sẽ thấy hoa hiện ra.', materials: '100% tơ tằm', technique: 'Dệt vân', dimensions: '180 x 45 cm', weight: '70 g', care: 'Giặt tay bằng nước mát, phơi trong bóng râm.', makingDays: 5, steps: [] }] },
  { name: 'Mây tre Đan Phượng', village: 'phu-vinh', craft: 'may', address: 'Thôn Phú Vinh', about: 'Nhóm sáu hộ cùng đan giỏ, khay và đèn từ mây tre.', artisan: { name: 'Lê Văn Mây', title: 'Thợ đan', birthYear: 1958, bio: 'Ông nhận dạy đan cho người trẻ trong làng.' },
    products: [{ name: 'Giỏ mây đan tay', nameEn: 'Handwoven rattan basket', craft: 'may', price: 260000, stock: 15, summary: 'Giỏ đi chợ, quai uốn liền thân.', summaryEn: 'A market basket with an integrated handle.', story: 'Mây được chẻ, tuốt nhẵn rồi mới đan. Quai uốn liền với khung nên xách nặng không bung.', materials: 'Mây, tre', technique: 'Đan lóng mốt', dimensions: '32 x 20 x 24 cm', weight: '480 g', care: 'Để nơi khô thoáng. Lau bằng khăn ẩm.', makingDays: 3, steps: [] }] },
];
export async function wipeDemo() {
  const w = (await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true))).map((x) => x.id);
  const u = (await db.select({ id: users.id }).from(users).where(eq(users.demo, true))).map((x) => x.id);
  await db.transaction(async (tx) => {
    if (w.length) {
      const o = (await tx.select({ id: orders.id }).from(orders).where(inArray(orders.workshopId, w))).map((x) => x.id);
      if (o.length) await tx.delete(orders).where(inArray(orders.id, o));
      await tx.delete(nfcTags).where(and(inArray(nfcTags.workshopId, w), eq(nfcTags.virtual, true)));
      await tx.delete(workshops).where(inArray(workshops.id, w));
    }
    if (u.length) {
      // Tài khoản mẫu có thể đã đặt đơn ở cơ sở thật; giữ đơn đó lại cho cơ sở, chỉ khóa tài khoản.
      const busy = (await tx.select({ id: orders.buyerId }).from(orders).where(inArray(orders.buyerId, u))).map((x) => x.id);
      const owns = (await tx.select({ id: workshops.ownerId }).from(workshops).where(inArray(workshops.ownerId, u))).map((x) => x.id);
      const keep = new Set([...busy, ...owns]), gone = u.filter((x) => !keep.has(x));
      if (keep.size) await tx.update(users).set({ locked: true, demo: false, email: null }).where(inArray(users.id, [...keep]));
      if (gone.length) { await tx.delete(images).where(inArray(images.ownerId, gone)); await tx.delete(users).where(inArray(users.id, gone)); }
    }
  });
}
export async function seedDemo(_adminId: string) {
  if ((await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length) throw new Oops('Dữ liệu mẫu đã có. Xóa trước nếu muốn tạo lại.');
  await seedVillages();
  const password = 'cham-' + code(6).toLowerCase(), passwordHash = await hashPassword(password);
  const [owner] = await db.insert(users).values({ name: 'Chủ xưởng mẫu', email: 'coso@cham.test', passwordHash, demo: true }).returning();
  const [buyer] = await db.insert(users).values({ name: 'Khách mẫu', email: 'khach@cham.test', phone: null, address: '12 Phố Huế', province: 'Hà Nội', passwordHash, demo: true }).returning();
  let first = true;
  for (const d of DEMO) {
    const [v] = await db.select().from(villages).where(eq(villages.slug, d.village));
    const [w] = await db.insert(workshops).values({ slug: `${slugify(d.name)}-mau`, name: d.name, ownerId: owner.id, villageId: v?.id, craft: d.craft, address: d.address, province: v?.province ?? 'Hà Nội', phone: '0900000000', about: d.about, status: 'approved', demo: true }).returning();
    await db.insert(members).values({ workshopId: w.id, userId: owner.id, role: 'owner' });
    const startsAt = new Date(Date.now() - 40 * 864e5), endsAt = new Date(Date.now() + 325 * 864e5);
    await db.insert(subscriptions).values({ workshopId: w.id, plan: 'pro', amount: PLANS.pro.price, ref: 'CHAM' + code(6), status: 'active', startsAt, endsAt });
    const [a] = await db.insert(artisans).values({ workshopId: w.id, ...d.artisan }).returning();
    const bytes = Buffer.from(artSvg(d.craft));
    for (const p of d.products) {
      const [im] = await db.insert(images).values({ ownerId: owner.id, mime: 'image/svg+xml', bytes, size: bytes.length }).returning();
      const [pr] = await db.insert(products).values({ ...p, workshopId: w.id, artisanId: a.id, forSale: true, status: 'active' }).returning();
      await db.insert(productImages).values({ productId: pr.id, imageId: im.id });
      const b = await issueBatch({ workshopId: w.id, productId: pr.id, quantity: 8, madeOn: today(), note: 'Lô mẫu', userId: owner.id });
      const pp = await db.select().from(passports).where(eq(passports.batchId, b.id)).orderBy(passports.serial);
      const cities = ['Hanoi', 'Da Nang', 'Ho Chi Minh City', 'Hue'];
      await db.insert(scans).values(Array.from({ length: 26 }, (_, i) => ({ passportId: pp[i % 8].id, workshopId: w.id, via: i % 3 ? 'qr' as const : 'nfc' as const, visitor: randomBytes(8).toString('hex'), city: cities[(i * 7) % 4], country: 'VN', createdAt: new Date(Date.now() - ((i * i * 1.3) % 29) * 864e5) })));
      if (first) {
        first = false;
        const u = 'FF' + randomBytes(6).toString('hex').toUpperCase();
        await db.insert(nfcTags).values({ uid: u, workshopId: w.id, virtual: true });
        await db.transaction((tx) => attachTag(tx, { uid: u, passport: pp[0], workshopId: w.id, userId: owner.id }));
        const base = { buyerId: buyer.id, workshopId: w.id, receiver: 'Khách mẫu', phone: '0900000001', address: '12 Phố Huế', province: 'Hà Nội', payment: 'cod' as const, total: p.price, commission: Math.round(p.price * 0.08) };
        const [done] = await db.insert(orders).values({ ...base, code: 'CH' + code(6), status: 'done', confirmedAt: startsAt, shippedAt: startsAt, doneAt: startsAt, paidAt: startsAt, createdAt: startsAt }).returning();
        const [it] = await db.insert(orderItems).values({ orderId: done.id, productId: pr.id, name: p.name, price: p.price, qty: 1 }).returning();
        await db.update(passports).set({ ownerId: buyer.id, claimedAt: new Date(), orderItemId: it.id }).where(eq(passports.id, pp[1].id));
        await db.insert(reviews).values({ productId: pr.id, orderId: done.id, userId: buyer.id, rating: 5, body: 'Nét vẽ rất có hồn, gói hàng kỹ. (Đánh giá mẫu)' });
        const [wait] = await db.insert(orders).values({ ...base, code: 'CH' + code(6) }).returning();
        await db.insert(orderItems).values({ orderId: wait.id, productId: pr.id, name: p.name, price: p.price, qty: 1 });
      }
    }
  }
  return password;
}
