import { relations, sql } from 'drizzle-orm';
import {
  bigint, boolean, customType, date, index, integer, jsonb, pgSchema, primaryKey, smallint, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';

/** Mọi bảng nằm trong schema riêng, nên dùng chung cơ sở dữ liệu với ứng dụng khác cũng không đụng nhau. */
export const cham = pgSchema('cham');
const pgTable = cham.table;

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });
const id = () => uuid('id').primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true });
const created = () => at('created_at').notNull().defaultNow();

/* ---------- Tài khoản ---------- */
export const users = pgTable('users', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').unique(),
  phone: text('phone').unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').$type<'user' | 'admin'>().notNull().default('user'),
  locked: boolean('locked').notNull().default(false),
  address: text('address'),
  province: text('province'),
  demo: boolean('demo').notNull().default(false),
  guest: boolean('guest').notNull().default(false), // tài khoản xem thử: xem được hết, không lưu được gì
  createdAt: created(),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(), // sha256 của token trong cookie
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  device: text('device').notNull().default(''),
  createdAt: created(),
  expiresAt: at('expires_at').notNull(),
}, (t) => [index('sessions_user').on(t.userId)]);

export const passwordResets = pgTable('password_resets', {
  id: text('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: at('expires_at').notNull(),
  usedAt: at('used_at'),
});

export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  resetAt: at('reset_at').notNull(),
});

export const settings = pgTable('settings', { key: text('key').primaryKey(), value: text('value').notNull() });

export const notifications = pgTable('notifications', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  body: text('body').notNull().default(''),
  href: text('href'),
  readAt: at('read_at'),
  createdAt: created(),
}, (t) => [index('notifications_user').on(t.userId, t.createdAt)]);

export const images = pgTable('images', {
  id: id(),
  ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
  secret: boolean('secret').notNull().default(false), // ảnh hóa đơn, ảnh báo cáo: chỉ người liên quan mở được
  reportEvidence: boolean('report_evidence').notNull().default(false), // ảnh báo cáo riêng tư ngay khi tải
  claimEvidence: boolean('claim_evidence').notNull().default(false), // ảnh bằng chứng riêng tư ngay khi tải, dùng cho yêu cầu nhận
  mime: text('mime').notNull(),
  bytes: bytea('bytes'), // trống khi ảnh nằm ở kho ngoài (R2)
  size: integer('size').notNull(),
  createdAt: created(),
});

/** Derived catalog previews only. Originals remain in images; deletion cascades. */
export const imageThumbnails = pgTable('image_thumbnails', {
  imageId: uuid('image_id').primaryKey().references(() => images.id, { onDelete: 'cascade' }),
  bytes: bytea('bytes').notNull(),
  sourceHash: text('source_hash').notNull(),
  etag: text('etag').notNull(),
  width: smallint('width').notNull(),
  height: smallint('height').notNull(),
  createdAt: created(),
});

/* ---------- Làng nghề, xưởng ---------- */
export const villages = pgTable('villages', {
  id: id(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  province: text('province').notNull(),
  craft: text('craft').notNull(),
  about: text('about').notNull().default(''),
  aboutEn: text('about_en').notNull().default(''),
});

export type Mile = { year: string; vi: string; en: string };
export const workshops = pgTable('workshops', {
  id: id(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  ownerId: uuid('owner_id').notNull().references(() => users.id),
  villageId: uuid('village_id').references(() => villages.id, { onDelete: 'set null' }),
  craft: text('craft').notNull(),
  about: text('about').notNull().default(''),
  aboutEn: text('about_en').notNull().default(''),
  tagline: text('tagline').notNull().default(''),
  taglineEn: text('tagline_en').notNull().default(''),
  heritage: text('heritage').notNull().default(''), // nghề có từ khi nào, ghi tự do: "thế kỷ 15", "trước Công nguyên"
  heritageEn: text('heritage_en').notNull().default(''),
  gallery: jsonb('gallery').$type<string[]>().notNull().default([]),
  pending: jsonb('pending').$type<Record<string, unknown> | null>(), // phần chữ xưởng vừa sửa, chờ duyệt
  timeline: jsonb('timeline').$type<Mile[]>().notNull().default([]),
  hours: text('hours').notNull().default(''),
  hoursEn: text('hours_en').notNull().default(''),
  website: text('website').notNull().default(''),
  facebook: text('facebook').notNull().default(''),
  visits: boolean('visits').notNull().default(false),
  visitNote: text('visit_note').notNull().default(''),
  visitNoteEn: text('visit_note_en').notNull().default(''),
  address: text('address').notNull(),
  province: text('province').notNull(),
  phone: text('phone').notNull(),
  founded: integer('founded'),
  coverId: uuid('cover_id').references(() => images.id, { onDelete: 'set null' }),
  status: text('status').$type<'pending' | 'approved' | 'rejected' | 'suspended'>().notNull().default('pending'),
  reviewNote: text('review_note'),
  bankBin: text('bank_bin'),
  bankAccount: text('bank_account'),
  bankHolder: text('bank_holder'),
  demo: boolean('demo').notNull().default(false),
  createdAt: created(),
});

export const members = pgTable('workshop_members', {
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: text('role').$type<'owner' | 'staff'>().notNull(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.workshopId, t.userId] }), index('members_user').on(t.userId)]);

export const invites = pgTable('invites', {
  id: text('id').primaryKey(),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  expiresAt: at('expires_at').notNull(),
  usedBy: uuid('used_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: created(),
});

export const artisans = pgTable('artisans', {
  id: id(),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  title: text('title').notNull().default(''),
  birthYear: integer('birth_year'),
  bio: text('bio').notNull().default(''),
  titleEn: text('title_en').notNull().default(''),
  bioEn: text('bio_en').notNull().default(''),
  imageId: uuid('image_id').references(() => images.id, { onDelete: 'set null' }),
  createdAt: created(),
});

/* ---------- Sản phẩm ---------- */
export type Step = { title: string; detail: string; image?: string };

export const products = pgTable('products', {
  id: id(),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  artisanId: uuid('artisan_id').references(() => artisans.id, { onDelete: 'set null' }),
  slug: text('slug').unique(),
  name: text('name').notNull(),
  nameEn: text('name_en').notNull().default(''),
  craft: text('craft').notNull(),
  summary: text('summary').notNull().default(''),
  summaryEn: text('summary_en').notNull().default(''),
  story: text('story').notNull().default(''),
  storyEn: text('story_en').notNull().default(''),
  materials: text('materials').notNull().default(''),
  materialsEn: text('materials_en').notNull().default(''),
  technique: text('technique').notNull().default(''),
  techniqueEn: text('technique_en').notNull().default(''),
  pattern: text('pattern').notNull().default(''),
  patternEn: text('pattern_en').notNull().default(''),
  source: text('source').notNull().default(''), // nguyên liệu lấy từ đâu
  sourceEn: text('source_en').notNull().default(''),
  origin: text('origin').notNull().default(''), // món này từ đâu ra, có từ bao giờ
  originEn: text('origin_en').notNull().default(''),
  usage: text('usage').notNull().default(''),
  usageEn: text('usage_en').notNull().default(''),
  ocop: smallint('ocop'),
  dimensions: text('dimensions').notNull().default(''),
  dimensionsEn: text('dimensions_en').notNull().default(''),
  weight: text('weight').notNull().default(''),
  care: text('care').notNull().default(''),
  careEn: text('care_en').notNull().default(''),
  makingDays: integer('making_days'),
  steps: jsonb('steps').$type<Step[]>().notNull().default([]),
  stepsEn: jsonb('steps_en').$type<Step[]>().notNull().default([]),
  price: integer('price'),
  stock: integer('stock').notNull().default(0),
  forSale: boolean('for_sale').notNull().default(false),
  status: text('status').$type<'draft' | 'pending' | 'rejected' | 'active' | 'archived'>().notNull().default('draft'),
  reviewNote: text('review_note'),
  submittedAt: at('submitted_at'),
  publishedAt: at('published_at'), // lần đầu lên trang; có rồi thì đường dẫn không đổi nữa
  createdAt: created(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [index('products_workshop').on(t.workshopId), index('products_status').on(t.status, t.craft)]);

export const productImages = pgTable('product_images', {
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  imageId: uuid('image_id').notNull().references(() => images.id, { onDelete: 'cascade' }),
  position: smallint('position').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.productId, t.imageId] })]);

/* ---------- Hộ chiếu ---------- */
export const batches = pgTable('batches', {
  id: id(),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  quantity: integer('quantity').notNull(),
  madeOn: date('made_on').notNull(),
  note: text('note').notNull().default(''),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: created(),
}, (t) => [index('batches_workshop').on(t.workshopId, t.createdAt)]);

export type Snapshot = {
  v: 1;
  product: { name: string; nameEn: string; craft: string; summary: string; summaryEn: string; story: string; materials: string; technique: string; dimensions: string; weight: string; care: string; makingDays: number | null; steps: Step[]; images: string[]; pattern?: string; patternEn?: string; source?: string; sourceEn?: string; ocop?: number | null; storyEn?: string; materialsEn?: string; techniqueEn?: string; dimensionsEn?: string; careEn?: string; stepsEn?: Step[]; origin?: string; originEn?: string; usage?: string; usageEn?: string };
  workshop: { name: string; address: string; province: string; village: string | null };
  artisan: { name: string; title: string; titleEn?: string } | null;
  madeOn: string;
};

export const passports = pgTable('passports', {
  id: id(),
  code: text('code').notNull().unique(),
  claimCode: text('claim_code').notNull(),
  note: text('note').notNull().default(''), // ghi chú riêng của xưởng: ai mua, ngày nào. Không bao giờ hiện cho khách
  serial: integer('serial').notNull(),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  batchId: uuid('batch_id').notNull().references(() => batches.id, { onDelete: 'cascade' }),
  snapshot: jsonb('snapshot').$type<Snapshot>().notNull(),
  snapshotHash: text('snapshot_hash').notNull(),
  status: text('status').$type<'active' | 'recalled'>().notNull().default('active'),
  recallNote: text('recall_note'),
  ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
  claimedAt: at('claimed_at'),
  orderItemId: uuid('order_item_id'),
  createdAt: created(),
}, (t) => [
  index('passports_batch').on(t.batchId), index('passports_owner').on(t.ownerId), index('passports_workshop').on(t.workshopId, t.createdAt),
  uniqueIndex('passports_serial').on(t.productId, t.serial),
]);

export type EventType = 'issued' | 'nfc' | 'shipped' | 'claimed' | 'transferred' | 'recalled' | 'restored';
export const passportEvents = pgTable('passport_events', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  passportId: uuid('passport_id').notNull().references(() => passports.id, { onDelete: 'cascade' }),
  type: text('type').$type<EventType>().notNull(),
  detail: text('detail').notNull().default(''),
  actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
  prevHash: text('prev_hash').notNull(),
  hash: text('hash').notNull(),
  at: at('at').notNull(),
}, (t) => [index('events_passport').on(t.passportId, t.id)]);

export const scans = pgTable('scans', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  passportId: uuid('passport_id').notNull().references(() => passports.id, { onDelete: 'cascade' }),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  via: text('via').$type<'qr' | 'nfc'>().notNull(),
  // Nullable on old rows: do not infer historic physical vs simulated NFC.
  provenance: text('provenance').$type<'qr_link'|'nfc_registered'|'nfc_simulated'>(),
  testActivity: boolean('test_activity'),
  visitor: text('visitor').notNull(),
  city: text('city'),
  country: text('country'),
  createdAt: created(),
}, (t) => [index('scans_passport').on(t.passportId, t.createdAt), index('scans_workshop').on(t.workshopId, t.createdAt)]);

export const nfcTags = pgTable('nfc_tags', {
  id: id(),
  uid: text('uid').notNull().unique(), // 14 ký tự hex
  passportId: uuid('passport_id').unique().references(() => passports.id, { onDelete: 'set null' }),
  workshopId: uuid('workshop_id').references(() => workshops.id, { onDelete: 'set null' }),
  counter: integer('counter').notNull().default(0),
  virtual: boolean('virtual').notNull().default(false),
  disabled: boolean('disabled').notNull().default(false),
  createdAt: created(),
});

export const transfers = pgTable('transfers', {
  id: text('id').primaryKey(),
  passportId: uuid('passport_id').notNull().references(() => passports.id, { onDelete: 'cascade' }),
  fromUser: uuid('from_user').notNull().references(() => users.id, { onDelete: 'cascade' }),
  message: text('message').notNull().default(''),
  kind: text('kind').$type<'gift' | 'sale'>().notNull().default('gift'),
  expiresAt: at('expires_at').notNull(),
  usedAt: at('used_at'),
});

/** Mất mã sở hữu: người giữ món đồ gửi bằng chứng, xưởng xem rồi đồng ý hoặc từ chối. */
export const claimRequests = pgTable('claim_requests', {
  id: id(),
  passportId: uuid('passport_id').notNull().references(() => passports.id, { onDelete: 'cascade' }),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  note: text('note').notNull().default(''),
  imageId: uuid('image_id').references(() => images.id, { onDelete: 'set null' }),
  status: text('status').$type<'open' | 'approved' | 'rejected'>().notNull().default('open'),
  answer: text('answer').notNull().default(''),
  createdAt: created(),
  decidedAt: at('decided_at'),
}, (t) => [index('claim_requests_workshop').on(t.workshopId, t.status)]);

/* ---------- Bài viết, cộng đồng ---------- */
export type PostKind = 'community' | 'guide' | 'tutorial' | 'travel' | 'tips' | 'story';
export const posts = pgTable('posts', {
  id: id(),
  slug: text('slug').notNull().unique(),
  kind: text('kind').$type<PostKind>().notNull(),
  authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
  workshopId: uuid('workshop_id').references(() => workshops.id, { onDelete: 'cascade' }),
  villageId: uuid('village_id').references(() => villages.id, { onDelete: 'set null' }),
  craft: text('craft').notNull().default(''),
  title: text('title').notNull(),
  titleEn: text('title_en').notNull().default(''),
  excerpt: text('excerpt').notNull().default(''),
  excerptEn: text('excerpt_en').notNull().default(''),
  body: text('body').notNull().default(''),
  bodyEn: text('body_en').notNull().default(''),
  coverId: uuid('cover_id').references(() => images.id, { onDelete: 'set null' }),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  status: text('status').$type<'draft' | 'pending' | 'published' | 'rejected' | 'hidden'>().notNull().default('draft'),
  reviewNote: text('review_note'),
  featured: boolean('featured').notNull().default(false),
  views: integer('views').notNull().default(0), // historical request tally; preserved
  qualifiedEngagedViews: integer('qualified_engaged_views').notNull().default(0),
  engagementSince: at('engagement_since').notNull().defaultNow(),
  demo: boolean('demo').notNull().default(false),
  publishedAt: at('published_at'),
  createdAt: created(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [index('posts_status').on(t.status, t.kind, t.publishedAt), index('posts_author').on(t.authorId), index('posts_workshop').on(t.workshopId)]);

// Short-lived, article-scoped random-token digests only. Not visitor profiles.
export const articleReadWindows = pgTable('article_read_windows', {
  postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  digest: text('digest').notNull(),
  expiresAt: at('expires_at').notNull(),
}, (t) => [primaryKey({ columns: [t.postId, t.digest] }), index('article_read_windows_expiry').on(t.expiresAt)]);

export const comments = pgTable('comments', {
  id: id(),
  postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  imageId: uuid('image_id').references(() => images.id, { onDelete: 'set null' }),
  flags: integer('flags').notNull().default(0), // số lần bị báo xấu
  hidden: boolean('hidden').notNull().default(false),
  createdAt: created(),
}, (t) => [index('comments_post').on(t.postId, t.createdAt)]);

export const reactions = pgTable('reactions', {
  postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<'like' | 'save'>().notNull(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.postId, t.userId, t.kind] })]);

export const follows = pgTable('follows', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.workshopId] })]);

/** Khách hỏi về món đồ, xin đến thăm, hỏi mua sỉ. Câu hỏi đã trả lời có thể hiện công khai. */
export const inquiries = pgTable('inquiries', {
  id: id(),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  kind: text('kind').$type<'question' | 'visit' | 'wholesale'>().notNull(),
  name: text('name').notNull(),
  contact: text('contact').notNull().default(''),
  message: text('message').notNull(),
  visitOn: date('visit_on'),
  people: integer('people'),
  reply: text('reply').notNull().default(''),
  shown: boolean('shown').notNull().default(false),
  status: text('status').$type<'new' | 'answered' | 'closed'>().notNull().default('new'),
  createdAt: created(),
  answeredAt: at('answered_at'),
}, (t) => [index('inquiries_workshop').on(t.workshopId, t.status, t.createdAt), index('inquiries_product').on(t.productId)]);

/** Optional guest reply email; only hashes of capability tokens are stored. */
export const guestReplyMail = pgTable('guest_reply_mail', {
  inquiryId: uuid('inquiry_id').primaryKey().references(() => inquiries.id, { onDelete: 'cascade' }),
  lang: text('lang').$type<'vi' | 'en'>().notNull(),
  addressHash: text('address_hash').notNull(),
  verifyHash: text('verify_hash').unique(),
  stopHash: text('stop_hash').notNull().unique(),
  readHash: text('read_hash').unique(),
  expiresAt: at('expires_at').notNull(),
  confirmedAt: at('confirmed_at'),
  stoppedAt: at('stopped_at'),
  claimedAt: at('claimed_at'),
  deliveredAt: at('delivered_at'),
  readExpiresAt: at('read_expires_at'),
});

export const reports = pgTable('reports', {
  id: id(),
  code: text('code').notNull().default(''),
  passportId: uuid('passport_id').references(() => passports.id, { onDelete: 'set null' }),
  workshopId: uuid('workshop_id').references(() => workshops.id, { onDelete: 'set null' }),
  reporterId: uuid('reporter_id').references(() => users.id, { onDelete: 'set null' }),
  contact: text('contact').notNull().default(''),
  reason: text('reason').notNull(),
  detail: text('detail').notNull().default(''),
  imageId: uuid('image_id').references(() => images.id, { onDelete: 'set null' }),
  status: text('status').$type<'open' | 'closed'>().notNull().default('open'),
  resolution: text('resolution'),
  createdAt: created(),
}, (t) => [index('reports_status').on(t.status, t.createdAt)]);

/** Ban quản lý làng nghề, sở ngành: chỉ xem số liệu tổng hợp của làng mình. */
export const villageManagers = pgTable('village_managers', {
  villageId: uuid('village_id').notNull().references(() => villages.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.villageId, t.userId] })]);

/** Người dùng chọn đáp án đúng khi AI đưa ba khả năng. Ảnh chỉ giữ khi họ cho phép. */
export const recognitions = pgTable('recognitions', {
  id: id(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  guesses: jsonb('guesses').$type<string[]>().notNull(),
  chosen: text('chosen').notNull(),
  craft: text('craft').notNull(),
  imageId: uuid('image_id').references(() => images.id, { onDelete: 'set null' }),
  createdAt: created(),
});

/* ---------- Mua bán ---------- */
export const favorites = pgTable('favorites', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.productId] })]);

// Bộ sưu tập do người dùng đặt tên, riêng tư mặc định; link chia sẻ được thu hồi bằng cách xóa token.
export const collections = pgTable('collections', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  shareToken: text('share_token').unique(),
  createdAt: created(),
  updatedAt: at('updated_at').notNull().defaultNow(),
}, (t) => [index('collections_user').on(t.userId, t.updatedAt)]);

export const collectionItems = pgTable('collection_items', {
  collectionId: uuid('collection_id').notNull().references(() => collections.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.collectionId, t.productId] }), index('collection_items_product').on(t.productId)]);

export const cartItems = pgTable('cart_items', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  qty: integer('qty').notNull(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.productId] })]);

export type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'done' | 'cancelled';
export const orders = pgTable('orders', {
  id: id(),
  code: text('code').notNull().unique(),
  buyerId: uuid('buyer_id').notNull().references(() => users.id),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id),
  status: text('status').$type<OrderStatus>().notNull().default('pending'),
  receiver: text('receiver').notNull(),
  phone: text('phone').notNull(),
  address: text('address').notNull(),
  province: text('province').notNull(),
  note: text('note').notNull().default(''),
  payment: text('payment').$type<'cod' | 'bank'>().notNull(),
  paidAt: at('paid_at'),
  total: integer('total').notNull(),
  commission: integer('commission').notNull(),
  carrier: text('carrier'),
  tracking: text('tracking'),
  cancelReason: text('cancel_reason'),
  createdAt: created(),
  confirmedAt: at('confirmed_at'),
  shippedAt: at('shipped_at'),
  doneAt: at('done_at'),
  cancelledAt: at('cancelled_at'),
}, (t) => [index('orders_buyer').on(t.buyerId, t.createdAt), index('orders_workshop').on(t.workshopId, t.status)]);

export const orderItems = pgTable('order_items', {
  id: id(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  price: integer('price').notNull(),
  qty: integer('qty').notNull(),
}, (t) => [index('order_items_order').on(t.orderId)]);

export const reviews = pgTable('reviews', {
  id: id(),
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  rating: smallint('rating').notNull(),
  body: text('body').notNull().default(''),
  createdAt: created(),
}, (t) => [uniqueIndex('reviews_once').on(t.orderId, t.productId), index('reviews_product').on(t.productId)]);

export const subscriptions = pgTable('subscriptions', {
  id: id(),
  workshopId: uuid('workshop_id').notNull().references(() => workshops.id, { onDelete: 'cascade' }),
  plan: text('plan').$type<'starter' | 'pro' | 'export'>().notNull(),
  gift: boolean('gift').notNull().default(false),
  amount: integer('amount').notNull(),
  ref: text('ref').notNull().unique(), // nội dung chuyển khoản
  status: text('status').$type<'pending' | 'active' | 'rejected'>().notNull().default('pending'),
  startsAt: at('starts_at'),
  endsAt: at('ends_at'),
  createdAt: created(),
}, (t) => [index('subs_workshop').on(t.workshopId, t.status)]);

/** Giao dịch SePay báo về. Khóa chính là mã của SePay nên báo lại nhiều lần vẫn chỉ ghi một dòng. */
export const payments = pgTable('payments', {
  id: text('id').primaryKey(),
  amount: integer('amount').notNull(),
  content: text('content').notNull(),
  reference: text('reference').notNull().default(''),
  bank: text('bank').notNull().default(''),
  subscriptionId: uuid('subscription_id').references(() => subscriptions.id, { onDelete: 'set null' }),
  result: text('result').$type<'matched' | 'short' | 'unmatched'>().notNull(),
  createdAt: created(),
});

/* ---------- Quan hệ ---------- */
/** Nhật ký quản trị: ai làm gì, lúc nào, vì sao. */
export const audits = pgTable('audits', {
  id: id(),
  actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  target: text('target').notNull().default(''),
  href: text('href'),
  detail: text('detail').notNull().default(''),
  createdAt: created(),
}, (t) => [index('audits_at').on(t.createdAt)]);
export const auditRel = relations(audits, ({ one }) => ({ actor: one(users, { fields: [audits.actorId], references: [users.id] }) }));
export const followRel = relations(follows, ({ one }) => ({ workshop: one(workshops, { fields: [follows.workshopId], references: [workshops.id] }), user: one(users, { fields: [follows.userId], references: [users.id] }) }));
export const workshopRel = relations(workshops, ({ one, many }) => ({
  village: one(villages, { fields: [workshops.villageId], references: [villages.id] }),
  owner: one(users, { fields: [workshops.ownerId], references: [users.id] }),
  products: many(products), artisans: many(artisans), members: many(members),
}));
export const villageRel = relations(villages, ({ many }) => ({ workshops: many(workshops) }));
export const postRel = relations(posts, ({ one, many }) => ({
  author: one(users, { fields: [posts.authorId], references: [users.id] }),
  workshop: one(workshops, { fields: [posts.workshopId], references: [workshops.id] }),
  village: one(villages, { fields: [posts.villageId], references: [villages.id] }),
  comments: many(comments),
}));
export const commentRel = relations(comments, ({ one }) => ({
  post: one(posts, { fields: [comments.postId], references: [posts.id] }), user: one(users, { fields: [comments.userId], references: [users.id] }),
}));
export const inquiryRel = relations(inquiries, ({ one }) => ({
  workshop: one(workshops, { fields: [inquiries.workshopId], references: [workshops.id] }), product: one(products, { fields: [inquiries.productId], references: [products.id] }),
}));
export const claimRequestRel = relations(claimRequests, ({ one }) => ({
  passport: one(passports, { fields: [claimRequests.passportId], references: [passports.id] }), user: one(users, { fields: [claimRequests.userId], references: [users.id] }), workshop: one(workshops, { fields: [claimRequests.workshopId], references: [workshops.id] }),
}));
export const memberRel = relations(members, ({ one }) => ({
  workshop: one(workshops, { fields: [members.workshopId], references: [workshops.id] }),
  user: one(users, { fields: [members.userId], references: [users.id] }),
}));
export const artisanRel = relations(artisans, ({ one, many }) => ({
  workshop: one(workshops, { fields: [artisans.workshopId], references: [workshops.id] }), products: many(products),
}));
export const productRel = relations(products, ({ one, many }) => ({
  workshop: one(workshops, { fields: [products.workshopId], references: [workshops.id] }),
  artisan: one(artisans, { fields: [products.artisanId], references: [artisans.id] }),
  images: many(productImages), reviews: many(reviews),
}));
export const productImageRel = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));
export const batchRel = relations(batches, ({ one, many }) => ({
  product: one(products, { fields: [batches.productId], references: [products.id] }), passports: many(passports),
}));
export const passportRel = relations(passports, ({ one, many }) => ({
  workshop: one(workshops, { fields: [passports.workshopId], references: [workshops.id] }),
  product: one(products, { fields: [passports.productId], references: [products.id] }),
  batch: one(batches, { fields: [passports.batchId], references: [batches.id] }),
  owner: one(users, { fields: [passports.ownerId], references: [users.id] }),
  orderItem: one(orderItems, { fields: [passports.orderItemId], references: [orderItems.id] }),
  tag: one(nfcTags, { fields: [passports.id], references: [nfcTags.passportId] }),
  events: many(passportEvents),
}));
export const eventRel = relations(passportEvents, ({ one }) => ({
  passport: one(passports, { fields: [passportEvents.passportId], references: [passports.id] }),
}));
export const tagRel = relations(nfcTags, ({ one }) => ({
  passport: one(passports, { fields: [nfcTags.passportId], references: [passports.id] }),
  workshop: one(workshops, { fields: [nfcTags.workshopId], references: [workshops.id] }),
}));
export const orderRel = relations(orders, ({ one, many }) => ({
  buyer: one(users, { fields: [orders.buyerId], references: [users.id] }),
  workshop: one(workshops, { fields: [orders.workshopId], references: [workshops.id] }),
  items: many(orderItems), reviews: many(reviews),
}));
export const orderItemRel = relations(orderItems, ({ one, many }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
  passports: many(passports),
}));
export const reviewRel = relations(reviews, ({ one }) => ({
  product: one(products, { fields: [reviews.productId], references: [products.id] }),
  order: one(orders, { fields: [reviews.orderId], references: [orders.id] }),
  user: one(users, { fields: [reviews.userId], references: [users.id] }),
}));
export const cartRel = relations(cartItems, ({ one }) => ({ product: one(products, { fields: [cartItems.productId], references: [products.id] }) }));
export const collectionRel = relations(collections, ({ many }) => ({ items: many(collectionItems) }));
export const collectionItemRel = relations(collectionItems, ({ one }) => ({
  collection: one(collections, { fields: [collectionItems.collectionId], references: [collections.id] }),
  product: one(products, { fields: [collectionItems.productId], references: [products.id] }),
}));
export const favRel = relations(favorites, ({ one }) => ({ product: one(products, { fields: [favorites.productId], references: [products.id] }) }));
export const subRel = relations(subscriptions, ({ one }) => ({ workshop: one(workshops, { fields: [subscriptions.workshopId], references: [workshops.id] }) }));
export const reportRel = relations(reports, ({ one }) => ({
  passport: one(passports, { fields: [reports.passportId], references: [passports.id] }),
  workshop: one(workshops, { fields: [reports.workshopId], references: [workshops.id] }),
  reporter: one(users, { fields: [reports.reporterId], references: [users.id] }),
}));
export const managerRel = relations(villageManagers, ({ one }) => ({ village: one(villages, { fields: [villageManagers.villageId], references: [villages.id] }), user: one(users, { fields: [villageManagers.userId], references: [users.id] }) }));
export const now = sql`now()`;
