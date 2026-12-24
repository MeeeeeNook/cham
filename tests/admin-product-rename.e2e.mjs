// Local, dedicated test database only. Never execute against a deployed site.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import pg from 'pg';
const base = new URL(process.env.BASE ?? 'http://127.0.0.1:3183');
const database = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/missing');
assert.ok(['localhost','127.0.0.1'].includes(base.hostname) && ['localhost','127.0.0.1'].includes(database.hostname));
assert.ok(database.pathname.includes('test'));
const client = new pg.Client({ connectionString: database.href });
await client.connect();
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args:['--no-sandbox'] });
const ctx = async () => {
  const c = await browser.newContext({baseURL:base.href, locale:'vi-VN'});
  await c.addCookies([{name:'cham_l',value:'vi',url:base.href}]); return c;
};
const admin=await ctx(), member=await ctx(), guest=await ctx();
const a=await admin.newPage(), m=await member.newPage(), g=await guest.newPage();
for(const p of [a,m,g]) p.setDefaultTimeout(20000);
const fill=(p,n,v)=>p.locator('[name="'+n+'"]').fill(v);
const save=p=>p.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
try {
  await a.goto('/khoi-tao');
  await a.getByLabel('Mã khởi tạo').fill(process.env.SETUP_TOKEN);
  await a.getByLabel('Họ tên').fill('Quản trị QA');
  await a.getByLabel('Số điện thoại hoặc email').fill('admin-rename@cham.test');
  await a.getByLabel('Mật khẩu',{exact:true}).fill('local-test-password-42');
  await a.getByRole('button',{name:'Nhận quyền quản trị'}).click();
  await a.waitForURL('**/quan-tri');
  await m.goto('/dang-ky');
  await m.getByLabel('Họ tên').fill('Chủ xưởng QA');
  await m.getByLabel('Số điện thoại hoặc email').fill('member-rename@cham.test');
  await m.getByLabel('Mật khẩu',{exact:true}).fill('local-test-password-42');
  await m.getByRole('checkbox').check(); await m.getByRole('button',{name:'Tạo tài khoản'}).click();
  await m.waitForURL(u=>u.pathname!=='/dang-ky');
  const owner=(await client.query("select id from cham.users where email='member-rename@cham.test'")).rows[0].id;
  const w=(await client.query("insert into cham.workshops(slug,name,owner_id,craft,address,province,phone,status,demo) values('local-rename-workshop','Xưởng QA',$1,'gom','Local QA','Hà Nội','0000000000','approved',true) returning id",[owner])).rows[0];
  const fixtures={};
  for(const status of ['active','pending','rejected','draft','archived']) {
    const r=await client.query("insert into cham.products(workshop_id,slug,name,name_en,craft,summary,story,origin,stock,price,status,review_note,published_at) values($1,$2,$3,$4,'gom','Mô tả QA','Nội dung gốc QA','Nguồn gốc QA',3,12000,$5,case when $5='rejected' then 'Lý do QA' else null end,case when $5 in ('active','archived') then now() else null end) returning *",[w.id,'local-rename-'+status,'Tên QA '+status,'Original QA '+status,status]);
    fixtures[status]=r.rows[0];
  }
  for(const [status,p] of Object.entries(fixtures)) {
    const route='/quan-tri/san-pham/'+p.id;
    await a.goto(route); await a.getByRole('link',{name:'Sửa tên sản phẩm',exact:true}).click();
    await fill(a,'name','Tên cập nhật '+status); await fill(a,'nameEn','Updated QA '+status);
    await save(a); await a.waitForURL('**?luu=1'); await a.getByRole('status').getByText('Đã lưu tên sản phẩm.').waitFor();
    const updated=(await client.query('select * from cham.products where id=$1',[p.id])).rows[0];
    assert.equal(updated.name,'Tên cập nhật '+status); assert.equal(updated.name_en,'Updated QA '+status);
    for(const k of Object.keys(p).filter(k=>!['name','name_en','updated_at'].includes(k))) assert.deepEqual(updated[k],p[k],k);
    if(status==='active'){
      const pub=await g.goto('/san-pham/'+p.slug); assert.equal(pub.status(),200);
      await g.getByRole('heading',{name:updated.name,exact:true}).first().waitFor();
    }
  }
  console.log('✓ rename all five states; public URL, origin, story, stock, status, workshop unchanged');
  const p=fixtures.active, route='/quan-tri/san-pham/'+p.id;
  const b=await admin.newPage();
  await b.goto(route+'?sua=1'); await fill(b,'name','Stale local name');
  await a.goto(route+'?sua=1'); await fill(a,'name','Tên mới nhất'); await save(a); await a.waitForURL('**?luu=1');
  await save(b); await b.getByText(/Sản phẩm vừa được sửa hoặc đổi trạng thái/).waitFor();
  assert.equal((await client.query('select name from cham.products where id=$1',[p.id])).rows[0].name,'Tên mới nhất');
  assert.equal((await m.goto(route+'?sua=1')).status(),404);
  assert.equal((await client.query("select count(*)::int n from cham.audits where action='Sửa tên sản phẩm'")).rows[0].n,6);
  console.log('✓ stale save rejected; non-admin blocked; audit records present');
} finally { await browser.close(); await client.end(); }
