// Run against a fresh, migrated local PostgreSQL test database and local Next server only.
// BASE=http://127.0.0.1:3179 DATABASE_URL=... SETUP_TOKEN=... node tests/admin-post-edit.e2e.mjs
import assert from 'node:assert/strict';
import { chromium, devices } from '@playwright/test';
import pg from 'pg';
const base = new URL(process.env.BASE ?? 'http://127.0.0.1:3179');
const database = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/missing');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname) && ['127.0.0.1','localhost'].includes(database.hostname), 'Local QA only');
assert.ok(database.pathname.includes('test'), 'Dedicated test database only');
const client = new pg.Client({ connectionString: database.href });
await client.connect();
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const ctx = async () => {
  const c = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, baseURL: base.href, locale: 'vi-VN' });
  await c.addCookies([{name:'cham_l',value:'vi',url:base.href}]); return c;
};
const f = (p,n) => p.locator(`[name="${n}"]`).first();
const press = (p,n) => p.getByRole('button',{name:n,exact:true}).last().click();
const see = (p,t) => p.getByText(t,{exact:true}).first().waitFor();
const admin = await ctx(), member = await ctx(), guest = await ctx();
const a = await admin.newPage(), m = await member.newPage(), g = await guest.newPage();
for (const p of [a,m,g]) p.setDefaultTimeout(20000);
try {
  await a.goto('/khoi-tao');
  await a.getByLabel('Mã khởi tạo').fill(process.env.SETUP_TOKEN);
  await a.getByLabel('Họ tên').fill('Quản trị QA');
  await a.getByLabel('Số điện thoại hoặc email').fill('admin-edits@cham.test');
  await a.getByLabel('Mật khẩu',{exact:true}).fill('local-test-password-42');
  await press(a,'Nhận quyền quản trị'); await a.waitForURL('**/quan-tri');
  await m.goto('/dang-ky');
  await m.getByLabel('Họ tên').fill('Tác giả QA');
  await m.getByLabel('Số điện thoại hoặc email').fill('member-edits@cham.test');
  await m.getByLabel('Mật khẩu',{exact:true}).fill('local-test-password-42');
  await m.getByRole('checkbox').check(); await press(m,'Tạo tài khoản');
  await m.waitForURL(u=>u.pathname!=='/dang-ky');
  const author=(await client.query("select id from cham.users where email='member-edits@cham.test'")).rows[0].id;
  const adminId=(await client.query("select id from cham.users where email='admin-edits@cham.test'")).rows[0].id;
  const long='Đoạn nội dung dài đủ để kiểm thử việc sửa bài, bao gồm câu thứ hai làm rõ nội dung của bài.';
  const fixtures = {};
  for (const status of ['published','pending','hidden','rejected','draft']) {
    const r = await client.query("insert into cham.posts(slug,kind,author_id,title,body,status,featured,views,demo,published_at,review_note) values($1,'community',$2,$3,$4,$5,true,17,true,case when $5='published' or $5='hidden' then now() else null end,case when $5='rejected' then 'Lý do ban đầu' else null end) returning *",[`local-edit-${status}`,author,`Bài QA ${status}`,long,status]);
    fixtures[status] = r.rows[0];
  }
  // Edit a post by someone else: existing ID/URL, status, byline, views, demo flag all stay the same.
  const p=fixtures.published, u=`/quan-tri/noi-dung/${p.id}`;
  await a.goto(u); await a.getByRole('link',{name:'Sửa bài',exact:true}).click();
  await f(a,'title').fill('Bài đã sửa song ngữ QA'); await f(a,'body').fill(long+' Nội dung bổ sung.');
  await a.getByRole('tab',{name:'English'}).click(); await f(a,'titleEn').fill('Edited bilingual QA post'); await f(a,'bodyEn').fill('This longer English text verifies that the editor saves both languages without changing the original author.');
  // Real image upload through the normal editor page.
  const pic = Buffer.from((await a.evaluate(()=>{const c=document.createElement('canvas'); c.width=24;c.height=24;const x=c.getContext('2d');x.fillStyle='#876543';x.fillRect(0,0,24,24);return c.toDataURL('image/png').split(',')[1]})),'base64');
  await a.locator('.pics input[type=file]').setInputFiles({name:'local-cover.png',mimeType:'image/png',buffer:pic});
  await a.locator('.pics img').waitFor();
  await press(a,'Lưu thay đổi'); await a.waitForURL('**?luu=1'); await see(a,'Đã lưu.');
  const updated=(await client.query('select * from cham.posts where id=$1',[p.id])).rows[0];
  for (const key of ['id','author_id','workshop_id','slug','status','featured','views','demo','published_at','review_note','created_at']) assert.deepEqual(updated[key],p[key],key);
  assert.equal(updated.title,'Bài đã sửa song ngữ QA'); assert.equal(updated.title_en,'Edited bilingual QA post'); assert.ok(updated.cover_id);
  assert.equal((await g.goto('/bai/'+p.slug)).status(),200);
  await g.getByRole('heading',{name:updated.title}).waitFor();
  assert.equal((await g.request.get('/anh/'+updated.cover_id)).status(),200);
  console.log('✓ published: title/body both languages and cover saved; original URL/byline/status/flags preserved');
  for (const status of ['pending','hidden','rejected','draft']) {
    const q=fixtures[status];
    await a.goto('/quan-tri/noi-dung/'+q.id);
    await a.getByRole('link',{name:'Sửa bài',exact:true}).click(); await f(a,'title').fill('Nội dung sửa '+status); await press(a,'Lưu thay đổi'); await a.waitForURL('**?luu=1');
    const row=(await client.query('select * from cham.posts where id=$1',[q.id])).rows[0];
    assert.equal(row.status,status); assert.equal(row.title,'Nội dung sửa '+status); assert.equal(row.slug,q.slug); assert.equal(row.review_note,q.review_note); assert.equal(row.author_id,author);
    assert.equal((await g.goto('/bai/'+q.slug)).status(),404);
  }
  console.log('✓ pending, hidden, rejected and draft stay unpublished and keep review notes');
  // Concurrent edit must be rejected instead of silently overwriting.
  const b=await admin.newPage(); await b.goto(u+'?sua=1'); await f(b,'title').fill('Bản cũ không được ghi đè');
  await a.goto(u+'?sua=1'); await f(a,'title').fill('Bản mới nhất được giữ'); await press(a,'Lưu thay đổi'); await a.waitForURL('**?luu=1');
  await press(b,'Lưu thay đổi'); await b.getByText(/Bài vừa được sửa hoặc đổi trạng thái/).waitFor();
  assert.equal((await client.query('select title from cham.posts where id=$1',[p.id])).rows[0].title,'Bản mới nhất được giữ');
  await b.close();
  console.log('✓ stale edit rejected');
  // Unauthorized member cannot open the admin editor; forging admin fields in their own editor is rejected.
  assert.equal((await m.goto(u+'?sua=1')).status(),404);
  await m.goto('/viet/'+fixtures.draft.id+'?sua=1');
  await m.locator('form.ed').waitFor();
  await m.locator('form.ed').evaluate(form=>{const i=document.createElement('input'); i.type='hidden';i.name='as';i.value='cham';form.append(i);});
  await press(m,'Lưu nháp'); await m.getByText(/Chỉ quản trị viên/).waitFor();
  assert.equal((await client.query('select title from cham.posts where id=$1',[fixtures.draft.id])).rows[0].title,'Nội dung sửa draft');
  console.log('✓ non-admin page and forged admin action rejected');
  // Existing editorial draft workflow still supports explicit publication.
  const draft=(await client.query("insert into cham.posts(slug,kind,author_id,title,title_en,body,body_en,status) values('local-editorial-draft','guide',$1,'Cẩm nang QA','QA guide',$2,$3,'draft') returning id",[adminId,long,'This is sufficiently long English content for the editorial draft to be published normally.'])).rows[0];
  await a.goto('/quan-tri/noi-dung/'+draft.id+'?sua=1'); await press(a,'Đăng bài'); await a.waitForURL('**?luu=1');
  assert.equal((await client.query('select status from cham.posts where id=$1',[draft.id])).rows[0].status,'published');
  assert.equal((await client.query("select count(*)::int n from cham.audits where action='Sửa bài'")).rows[0].n,6);
  console.log('✓ explicit editorial draft publishing and edit audit records');
} finally { await browser.close(); await client.end(); }
