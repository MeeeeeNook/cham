import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { artisans, db, images, members, nfcTags, orders, passports, productImages, products, scans, subscriptions, users, villages, workshops } from '@/db';
import { PLANS, today } from './format';
import { mediaPut } from './media';
import { issueBatch } from './passport';
import { hashPassword } from './password';
import { attachTag } from './tag';
import { code, Oops, slugify } from './util';

const V: [string, string, string, string, string][] = [
  ['Bát Tràng', 'Hà Nội', 'gom', 'Làng gốm bên sông Hồng, nổi tiếng với gốm men lam, men rạn và đồ thờ.', 'A pottery village on the Red River, known for blue-and-white, crackle glaze and altar ware.'],
  ['Phù Lãng', 'Bắc Ninh', 'gom', 'Gốm men da lươn, dáng chắc, thường nung bằng củi.', 'Eel-skin brown glazes, sturdy shapes, usually wood-fired.'],
  ['Chu Đậu', 'Hải Phòng', 'gom', 'Dòng gốm cổ có hoa văn vẽ tay, từng được bán ra nhiều nước.', 'An old ceramic line with hand-painted patterns, once traded to many countries.'],
  ['Thanh Hà', 'Đà Nẵng', 'gom', 'Làng gốm đất nung bên sông Thu Bồn, gần phố cổ Hội An.', 'Terracotta village on the Thu Bồn river, near Hội An old town.'],
  ['Bàu Trúc', 'Khánh Hòa', 'gom', 'Gốm Chăm nặn tay không dùng bàn xoay, nung lộ thiên.', 'Cham pottery built by hand without a wheel and fired in the open air.'],
  ['Vạn Phúc', 'Hà Nội', 'lua', 'Làng lụa Hà Đông, được biết đến với lụa vân.', 'The silk village of Hà Đông, known for patterned vân silk.'],
  ['Nha Xá', 'Ninh Bình', 'lua', 'Làng dệt lụa, đũi bên sông Hồng.', 'A silk and raw-silk village on the Red River.'],
  ['Tân Châu', 'An Giang', 'lua', 'Quê của lãnh Mỹ A, lụa đen nhuộm từ trái mặc nưa.', 'Home of lãnh Mỹ A, black silk dyed with mặc nưa fruit.'],
  ['Mỹ Nghiệp', 'Khánh Hòa', 'det', 'Làng dệt thổ cẩm của người Chăm.', 'A Cham brocade-weaving village.'],
  ['Lùng Tám', 'Tuyên Quang', 'det', 'Vải lanh của người Mông, nhuộm chàm và vẽ sáp ong.', 'Hmong hemp cloth, dyed with indigo and drawn in beeswax.'],
  ['Phú Vinh', 'Hà Nội', 'may', 'Làng mây tre đan với nhiều kiểu đan khó.', 'A rattan and bamboo village with many difficult weaves.'],
  ['Kim Sơn', 'Ninh Bình', 'may', 'Vùng dệt chiếu và đan đồ cói ven biển.', 'A coastal area for sedge mats and woven sedge goods.'],
  ['Hạ Thái', 'Hà Nội', 'sonmai', 'Làng sơn mài với kỹ thuật cẩn vỏ trứng, vẽ nhiều lớp.', 'A lacquer village using eggshell inlay and many painted layers.'],
  ['Kim Bồng', 'Đà Nẵng', 'go', 'Làng mộc ở Hội An, làm nhà, đóng ghe và chạm khắc.', 'Carpenters of Hội An: houses, boats and carving.'],
  ['Đồng Kỵ', 'Bắc Ninh', 'go', 'Làng đồ gỗ mỹ nghệ, mạnh về khảm và chạm.', 'A fine-furniture village, strong in inlay and carving.'],
  ['Chuông', 'Hà Nội', 'non', 'Làng nón lá có phiên chợ nón truyền thống.', 'A conical-hat village with its own traditional hat market.'],
  ['Đông Hồ', 'Bắc Ninh', 'giay', 'Tranh dân gian in khắc gỗ trên giấy điệp.', 'Folk woodblock prints on shell-coated điệp paper.'],
  ['Sình', 'Huế', 'giay', 'Tranh giấy in mộc bản, gắn với tín ngưỡng dân gian xứ Huế.', 'Woodblock paper prints tied to folk beliefs in Huế.'],
  ['Đại Bái', 'Bắc Ninh', 'kimloai', 'Làng gò và đúc đồng lâu đời.', 'A long-standing copper beating and casting village.'],
  ['Phước Kiều', 'Đà Nẵng', 'kimloai', 'Làng đúc đồng, nổi tiếng với cồng chiêng.', 'Bronze casters known for gongs.'],
  ['Non Nước', 'Đà Nẵng', 'da', 'Làng đá mỹ nghệ dưới chân Ngũ Hành Sơn.', 'Stone carvers at the foot of the Marble Mountains.'],
  ['Quất Động', 'Hà Nội', 'theu', 'Làng thêu tay của vùng Thường Tín.', 'Hand embroidery village in the Thường Tín area.'],
];
export async function seedVillages() {
  return (await db.insert(villages).values(V.map(([name, province, craft, about, aboutEn]) => ({ slug: slugify(name), name, province, craft, about, aboutEn }))).onConflictDoUpdate({ target: villages.slug, set: { aboutEn: sql`case when ${villages.aboutEn} = '' then excluded.about_en else ${villages.aboutEn} end` } }).returning({ id: villages.id })).length;
}
type S2 = [string, string, string, string, string?]; // tên bước, mô tả, bản tiếng Anh của hai ô đó, tệp ảnh
type P = { pic: string; name: string; nameEn: string; craft: string; summary: string; summaryEn: string; story: string; storyEn: string; materials: string; materialsEn: string; technique: string; techniqueEn: string; dimensions: string; dimensionsEn: string; weight: string; care: string; careEn: string; makingDays: number; steps: S2[]; pending?: boolean };
type W = { name: string; village: string; craft: string; address: string; about: string; aboutEn: string; artisan: { name: string; title: string; titleEn: string; birthYear: number; bio: string; bioEn: string }; products: P[] };
const DEMO: W[] = [
  { name: 'Gốm Bến Lam', village: 'bat-trang', craft: 'gom', address: 'Xóm 3, Bát Tràng', about: 'Xưởng gia đình làm gốm men lam. Đất lọc tại xưởng, hoa văn vẽ tay từng chiếc.', aboutEn: 'A family workshop making blue-and-white ceramics. The clay is refined on site and every piece is painted by hand.',
    artisan: { name: 'Nguyễn Văn Thổ', title: 'Thợ vẽ men lam', titleEn: 'Blue-and-white painter', birthYear: 1962, bio: 'Học vẽ men từ năm 15 tuổi. Ông chuyên hoa sen và sóng nước.', bioEn: 'He began learning glaze painting at 15 and is known for lotus and wave patterns.' },
    products: [
      { pic: 'binh', name: 'Bình gốm men lam vẽ sen', nameEn: 'Blue-and-white vase with lotus', craft: 'gom', summary: 'Bình cắm hoa cao 28 cm, sen vẽ tay dưới men.', summaryEn: 'A 28 cm flower vase with lotus painted by hand under the glaze.', story: 'Bình được chuốt trên bàn xoay rồi phơi trong bóng râm. Khi đất vừa khô mặt, người thợ vẽ sen bằng bút lông với màu cô-ban, xong mới phủ men.\n\nVì vẽ tay nên không có hai bông sen giống hệt nhau. Nét đậm nhạt là do lượng nước trong bút.', storyEn: 'The vase is thrown on the wheel and dried in the shade. When the surface is just firm, the painter draws the lotus in cobalt with a soft brush, and only then adds the glaze.\n\nBecause it is painted by hand, no two flowers are alike. Darker and lighter strokes come from how much water the brush holds.', materials: 'Đất sét trắng, men tro, oxit cô-ban', materialsEn: 'White clay, ash glaze, cobalt oxide', technique: 'Chuốt bàn xoay, vẽ dưới men', techniqueEn: 'Wheel-thrown, underglaze painting', dimensions: 'Cao 28 cm, đường kính 16 cm', dimensionsEn: '28 cm tall, 16 cm across', weight: '1,4 kg', care: 'Rửa bằng nước ấm, lau khô. Tránh va đập ở miệng bình.', careEn: 'Rinse with warm water and dry. Protect the rim from knocks.', makingDays: 18, steps: [['Lọc đất', 'Đất ngâm trong bể, khuấy rồi lọc ba lần để bỏ sạn. Để ráo vài ngày cho dẻo mới nhào.', 'Refining the clay', 'The clay is soaked, stirred and sieved three times to remove grit, then left a few days until it is soft enough to knead.', 'binh-b1.jpg'], ['Chuốt dáng', 'Lên dáng trên bàn xoay bằng hai bàn tay. Xong phơi trong bóng râm, phơi nắng là nứt.', 'Throwing', 'Shaped by both hands on the wheel, then dried in the shade. In the sun it would crack.', 'binh-b2.jpg'], ['Vẽ sen', 'Vẽ khi đất vừa khô mặt. Nét đậm nhạt là do lượng nước trong bút, vẽ hỏng là bỏ cả chiếc.', 'Painting the lotus', 'Painted when the surface is just firm. The water in the brush makes a stroke dark or light, and one slip means starting over.', 'binh-b3.jpg'], ['Phủ men, nung', 'Nhúng men tro rồi xếp vào lò. Nung khoảng một ngày đêm, để nguội trong lò thêm một ngày.', 'Glazing and firing', 'Dipped in ash glaze and stacked in the kiln. Fired for about a day and a night, then left inside another day to cool.', 'binh-b4.jpg']] },
      { pic: 'am', name: 'Bộ ấm trà men lam', nameEn: 'Blue-and-white tea set', craft: 'gom', summary: 'Một ấm, năm chén, vẽ sóng nước.', summaryEn: 'One pot and five cups painted with waves.', story: 'Ấm rót gọn, nắp khít. Chén vừa tay, thành mỏng để giữ hương trà.', storyEn: 'The pot pours cleanly and the lid sits tight. The cups fit the palm, with thin walls that hold the scent of the tea.', materials: 'Đất sét trắng, men tro', materialsEn: 'White clay, ash glaze', technique: 'Rót khuôn, sửa tay, vẽ dưới men', techniqueEn: 'Slip-cast, finished by hand, underglaze painting', dimensions: 'Ấm 450 ml, chén 60 ml', dimensionsEn: 'Pot 450 ml, cups 60 ml', weight: '1,1 kg', care: 'Tráng nước nóng trước khi pha. Không dùng lò vi sóng.', careEn: 'Warm with hot water before brewing. Not for microwaves.', makingDays: 21, steps: [['Rót khuôn', 'Đất lỏng rót vào khuôn thạch cao, chờ thành ấm đủ dày thì đổ phần thừa.', 'Casting', 'Liquid clay is poured into a plaster mould and the rest tipped out once the wall is thick enough.'], ['Gắn vòi, gắn quai', 'Vòi và quai làm riêng, gắn bằng tay lúc đất còn ẩm. Lệch một chút là rót nhỏ giọt.', 'Adding spout and handle', 'Made separately and joined by hand while damp. A small slip and the pot drips.'], ['Vẽ sóng, nung', 'Vẽ từng hàng sóng quanh thân rồi phủ men, nung một lần.', 'Painting waves, firing', 'Waves are painted row by row, then the set is glazed and fired once.', 'am-2.jpg']] },
    ] },
  { name: 'Lụa Sông Nhuệ', village: 'van-phuc', craft: 'lua', address: 'Ngõ dệt, Vạn Phúc', about: 'Dệt lụa tơ tằm khổ hẹp, nhuộm theo mẻ nhỏ.', aboutEn: 'Narrow-width mulberry silk, woven and dyed in small batches.',
    artisan: { name: 'Trần Thị Tơ', title: 'Thợ dệt', titleEn: 'Weaver', birthYear: 1970, bio: 'Bà đứng khung dệt hơn ba mươi năm.', bioEn: 'She has worked at the loom for more than thirty years.' },
    products: [{ pic: 'khan', name: 'Khăn lụa vân hoa cúc', nameEn: 'Silk scarf with chrysanthemum weave', craft: 'lua', summary: 'Khăn tơ tằm, hoa cúc dệt chìm trên nền đỏ.', summaryEn: 'Mulberry silk scarf with chrysanthemums woven into a red ground.', story: 'Hoa văn nằm ngay trong sợi dệt, không in. Nghiêng khăn dưới nắng sẽ thấy hoa hiện ra.', storyEn: 'The pattern is part of the weave, not a print. Tilt the scarf in the light and the flowers appear.', materials: '100% tơ tằm', materialsEn: '100% mulberry silk', technique: 'Dệt vân', techniqueEn: 'Patterned weave', dimensions: '180 x 45 cm', dimensionsEn: '180 x 45 cm', weight: '70 g', care: 'Giặt tay bằng nước mát, phơi trong bóng râm.', careEn: 'Hand wash in cool water and dry in the shade.', makingDays: 5, steps: [['Mắc sợi', 'Hàng nghìn sợi dọc được luồn qua khung theo đúng thứ tự.', 'Warping', 'Thousands of warp threads are drawn through the loom in order.'], ['Dệt vân', 'Hoa cúc hiện dần theo từng nhịp thoi. Một ngày dệt được chừng một chiếc rưỡi.', 'Weaving', 'The chrysanthemums appear pick by pick. A day yields about one and a half scarves.', 'khan-2.jpg'], ['Nhuộm đỏ', 'Nhuộm từng mẻ nhỏ, xả nước cho tới khi hết phai rồi phơi trong nhà.', 'Dyeing', 'Dyed in small batches, rinsed until the water runs clear and dried indoors.']] }] },
  { name: 'Mây tre Phú Hoa', village: 'phu-vinh', craft: 'may', address: 'Thôn Phú Vinh', about: 'Nhóm sáu hộ cùng đan giỏ, khay và đèn từ mây tre.', aboutEn: 'Six households weaving baskets, trays and lamps together from rattan and bamboo.',
    artisan: { name: 'Lê Văn Mây', title: 'Thợ đan', titleEn: 'Basket weaver', birthYear: 1958, bio: 'Ông nhận dạy đan cho người trẻ trong làng.', bioEn: 'He teaches weaving to young people in the village.' },
    products: [{ pic: 'gio', name: 'Giỏ mây đan tay', nameEn: 'Handwoven rattan basket', craft: 'may', summary: 'Giỏ đi chợ, quai uốn liền thân.', summaryEn: 'A market basket with the handle bent into the frame.', story: 'Mây được chẻ, tuốt nhẵn rồi mới đan. Quai uốn liền với khung nên xách nặng không bung.', storyEn: 'The rattan is split and smoothed before weaving. The handle is bent as one with the frame, so it holds under weight.', materials: 'Mây, tre', materialsEn: 'Rattan, bamboo', technique: 'Đan lóng mốt', techniqueEn: 'Plain one-over-one weave', dimensions: '32 x 20 x 24 cm', dimensionsEn: '32 x 20 x 24 cm', weight: '480 g', care: 'Để nơi khô thoáng. Lau bằng khăn ẩm.', careEn: 'Keep dry and airy. Wipe with a damp cloth.', makingDays: 3, steps: [['Chẻ và tuốt mây', 'Mây tươi chẻ nhỏ, tuốt cho nhẵn và đều sợi, rồi phơi.', 'Splitting the rattan', 'Fresh rattan is split, drawn smooth and even, then dried.'], ['Đan đáy, lên thân', 'Đan từ đáy lên, vừa đan vừa kéo cho chặt tay.', 'Weaving', 'Woven from the base upward, pulled tight along the way.', 'gio-2.jpg'], ['Uốn quai', 'Hơ nóng cho dẻo rồi uốn liền vào khung, quấn mây giữ lại.', 'Bending the handle', 'Warmed until it bends, fixed into the frame and bound with rattan.']] },
      { pic: 'non', name: 'Nón lá khâu tay', nameEn: '', craft: 'non', summary: 'Nón mười sáu vành, khâu cước tay.', summaryEn: '', story: 'Lá được phơi sương rồi là phẳng trên mâm nóng. Người thợ xếp lá lên khung mười sáu vành, khâu từng mũi đều nhau.', storyEn: '', materials: 'Lá lụi, vành tre, cước', materialsEn: '', technique: 'Khâu tay', techniqueEn: '', dimensions: 'Đường kính 41 cm', dimensionsEn: '', weight: '120 g', care: 'Tránh gấp và để gần lửa.', careEn: '', makingDays: 2, steps: [], pending: true }] },
  { name: 'Sơn mài Hạ Nguyên', village: 'ha-thai', craft: 'sonmai', address: 'Thôn Hạ Thái', about: 'Làm hộp và tranh sơn mài, mài nước nhiều lượt.', aboutEn: 'Lacquer boxes and panels, sanded under water coat after coat.',
    artisan: { name: 'Đỗ Thị Son', title: 'Thợ cẩn trứng', titleEn: 'Eggshell inlay artist', birthYear: 1975, bio: 'Bà chuyên cẩn vỏ trứng và vẽ vàng.', bioEn: 'She specialises in eggshell inlay and gold drawing.' },
    products: [{ pic: 'hop', name: 'Hộp sơn mài cẩn trứng', nameEn: 'Lacquer box with eggshell crane', craft: 'sonmai', summary: 'Hộp tròn, nắp đỏ, hình cò ghép từ vỏ trứng.', summaryEn: 'A round box with a red lid and a crane made of eggshell.', story: 'Thân cò ghép từ những mảnh vỏ trứng nhỏ, phủ sơn rồi mài nước cho hiện lên. Mỗi lớp sơn phải đợi khô mới mài lớp tiếp theo.', storyEn: 'The crane is pieced together from tiny bits of eggshell, covered in lacquer, then sanded under water until it shows again. Each coat has to dry before the next is sanded.', materials: 'Cốt gỗ, sơn ta, vỏ trứng, bột vàng', materialsEn: 'Wood core, natural lacquer, eggshell, gold powder', technique: 'Cẩn trứng, mài nước', techniqueEn: 'Eggshell inlay, wet sanding', dimensions: 'Đường kính 18 cm, cao 8 cm', dimensionsEn: '18 cm across, 8 cm tall', weight: '520 g', care: 'Lau bằng khăn mềm. Tránh nắng gắt.', careEn: 'Wipe with a soft cloth. Keep out of strong sun.', makingDays: 45, steps: [['Làm cốt', 'Cốt gỗ bọc vải, hom sơn cho phẳng rồi chờ khô.', 'Building the core', 'A wooden core is wrapped in cloth, filled with lacquer paste and left to dry.'], ['Cẩn trứng', 'Vỏ trứng đập vụn, gắn từng mảnh nhỏ lên hình con cò.', 'Eggshell inlay', 'Crushed eggshell is set piece by piece to form the crane.', 'hop-2.jpg'], ['Phủ sơn, mài nước', 'Phủ nhiều lớp sơn, mỗi lớp khô mới mài với nước cho hình hiện lên.', 'Lacquering and sanding', 'Many coats of lacquer, each sanded under water once dry until the picture shows through.']] }] },
];
const file = (n: string) => readFile(join(process.cwd(), 'public', 'mau', n));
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
async function put(name: string, ownerId: string) {
  const bytes = await file(name), id = randomUUID();
  await db.insert(images).values({ id, ownerId, mime: 'image/jpeg', bytes: (await mediaPut(id, bytes, 'image/jpeg')) ? null : bytes, size: bytes.length });
  return id;
}
async function stepsOf(steps: S2[], ownerId: string) {
  const shots: (string | undefined)[] = [];
  for (const s of steps) shots.push(s[4] ? await put(s[4], ownerId) : undefined);
  return { steps: steps.map(([title, detail], i) => ({ title, detail, ...(shots[i] ? { image: shots[i] } : {}) })), stepsEn: steps.map(([, , title, detail]) => ({ title, detail })) };
}
/** Bổ sung quy trình có ảnh cho dữ liệu mẫu đã nạp trước đó, giữ nguyên hộ chiếu và mã. */
export async function refreshDemo() {
  for (const d of DEMO) for (const p of d.products.filter((x) => x.steps.length)) {
    const [r] = await db.select({ id: products.id, owner: workshops.ownerId }).from(products).innerJoin(workshops, eq(workshops.id, products.workshopId)).where(and(eq(workshops.demo, true), eq(products.name, p.name)));
    if (r) await db.update(products).set({ ...(await stepsOf(p.steps, r.owner)), price: null, forSale: false }).where(eq(products.id, r.id));
  }
}
export async function seedDemo() {
  if ((await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length) throw new Oops('Dữ liệu mẫu đã có. Xóa trước nếu muốn tạo lại.');
  await seedVillages();
  const password = 'cham-' + code(6).toLowerCase(), passwordHash = await hashPassword(password);
  const [owner] = await db.insert(users).values({ name: 'Chủ xưởng mẫu', email: 'coso@cham.test', passwordHash, demo: true }).returning();
  const [buyer] = await db.insert(users).values({ name: 'Khách mẫu', email: 'khach@cham.test', phone: null, address: '12 Phố Huế', province: 'Hà Nội', passwordHash, demo: true }).returning();
  let first = true;
  for (const d of DEMO) {
    const [v] = await db.select().from(villages).where(eq(villages.slug, d.village));
    const [w] = await db.insert(workshops).values({ slug: `${slugify(d.name)}-mau`, name: d.name, ownerId: owner.id, villageId: v?.id, craft: d.craft, address: d.address, province: v?.province ?? 'Hà Nội', phone: '0900000000', about: d.about, aboutEn: d.aboutEn, status: 'approved', demo: true }).returning();
    await db.insert(members).values({ workshopId: w.id, userId: owner.id, role: 'owner' });
    const startsAt = new Date(Date.now() - 40 * 864e5), endsAt = new Date(Date.now() + 325 * 864e5);
    await db.insert(subscriptions).values({ workshopId: w.id, plan: 'pro', amount: PLANS.pro.price, ref: 'CHAM' + code(6), status: 'active', startsAt, endsAt });
    const [a] = await db.insert(artisans).values({ workshopId: w.id, ...d.artisan }).returning();
    for (const { pic, steps, pending, ...p } of d.products) {
      const ims: string[] = [];
      for (const n of [1, 2]) ims.push(await put(`${pic}-${n}.jpg`, owner.id));
      const [pr] = await db.insert(products).values({ ...p, ...(await stepsOf(steps, owner.id)), workshopId: w.id, artisanId: a.id, status: pending ? 'pending' : 'active', submittedAt: new Date() }).returning();
      await db.insert(productImages).values(ims.map((imageId, position) => ({ productId: pr.id, imageId, position })));
      if (pending) continue; // để lại một món cho quản trị viên thử duyệt
      const b = await issueBatch({ workshopId: w.id, productId: pr.id, quantity: 8, madeOn: today(), note: 'Lô mẫu', userId: owner.id });
      const pp = await db.select().from(passports).where(eq(passports.batchId, b.id)).orderBy(passports.serial);
      const cities = ['Hanoi', 'Da Nang', 'Ho Chi Minh City', 'Hue'];
      await db.insert(scans).values(Array.from({ length: 26 }, (_, i) => ({ passportId: pp[i % 8].id, workshopId: w.id, via: i % 3 ? 'qr' as const : 'nfc' as const, visitor: randomBytes(8).toString('hex'), city: cities[(i * 7) % 4], country: 'VN', createdAt: new Date(Date.now() - ((i * i * 1.3) % 29) * 864e5) })));
      if (first) {
        first = false;
        const u = 'FF' + randomBytes(6).toString('hex').toUpperCase();
        await db.insert(nfcTags).values({ uid: u, workshopId: w.id, virtual: true });
        await db.transaction((tx) => attachTag(tx, { uid: u, passport: pp[0], workshopId: w.id, userId: owner.id }));
        await db.update(passports).set({ ownerId: buyer.id, claimedAt: new Date() }).where(eq(passports.id, pp[1].id));
      }
    }
  }
  return password;
}
