/** Isolated local browser test. Seed baseline demo before app start. */
import assert from 'node:assert/strict';
import { createHash, randomBytes, scryptSync } from 'node:crypto';
import { Client } from 'pg';
import { chromium } from '@playwright/test';
const dsn=new URL(process.env.DATABASE_URL||'http://invalid'),base=new URL(process.env.BASE||'http://127.0.0.1:3151');
assert.equal(dsn.hostname,'127.0.0.1');assert.equal(dsn.pathname,'/cham_admin_roles_ui_test');assert.equal(base.hostname,'127.0.0.1');assert(!Object.keys(process.env).some(k=>/^CHAM.*_URL/.test(k)&&process.env[k]));
const db=new Client({connectionString:process.env.DATABASE_URL});await db.connect();const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
const pw='local-preview-qa-123',salt=randomBytes(16),hash=`scrypt$${salt.toString('base64')}$${scryptSync(pw,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024}).toString('base64')}`;
async function user(name,role='user',demo=false,guest=false,locked=false){return (await db.query('insert into cham.users(name,email,password_hash,role,demo,guest,locked) values($1,$2,$3,$4,$5,$6,$7) returning id',[name,`${name}@example.invalid`,hash,role,demo,guest,locked])).rows[0].id;}
async function person(id){const ctx=await browser.newContext({baseURL:base.origin,viewport:{width:390,height:844}});await ctx.addCookies([{name:'cham_l',value:'vi',url:base.origin}]);if(id){const token=randomBytes(32).toString('base64url');await db.query(`insert into cham.sessions(id,user_id,expires_at) values($1,$2,now()+interval '1 hour')`,[createHash('sha256').update(token).digest('hex'),id]);await ctx.addCookies([{name:'cham_s',value:token,url:base.origin,httpOnly:true}]);}return {ctx,p:await ctx.newPage()};}
const role=async id=>(await db.query('select role from cham.users where id=$1',[id])).rows[0].role;
async function waitRole(id,want){for(let i=0;i<50;i++){if(await role(id)===want)return;await new Promise(ok=>setTimeout(ok,100));}assert.equal(await role(id),want);}
try{
 const adminId=await user('qa-role-admin','admin'),ordinaryId=await user('qa-role-target'),demoId=await user('qa-role-demo','user',true),fakeDemo=await user('qa-role-fake-demo','admin',true),fakeGuest=await user('qa-role-fake-guest','admin',true,true),locked=await user('qa-role-locked','admin',false,false,true);
 const [preview]=(await db.query("select id from cham.users where email='xemthu@cham.test' and demo and guest and not locked")).rows;assert(preview);
 const [editorial]=(await db.query("select u.id,u.locked,u.demo,u.guest,u.role,count(p.id)::int as posts from cham.users u left join cham.posts p on p.author_id=u.id and p.workshop_id is null where u.email='bien-tap-demo@cham.test' group by u.id")).rows;
 assert(editorial?.locked&&editorial.demo&&editorial.guest&&editorial.role==='user');assert.equal(editorial.posts,27,'All seeded editorial posts belong to the locked editorial author');
 const [oldDemo]=(await db.query(`select w.id,w.slug from cham.workshops w join cham.workshop_members m on m.workshop_id=w.id where w.demo and w.status='approved' and m.user_id=$1 order by w.created_at,w.slug limit 1`,[preview.id])).rows;assert(oldDemo);
 const [realShop]=(await db.query("insert into cham.workshops(name,slug,owner_id,craft,address,province,phone,status) values('QA private real shop','qa-private-real-shop',$1,'gom','Local fixture','Hà Nội','','approved') returning id,slug",[ordinaryId])).rows;
 await db.query("insert into cham.workshop_members(workshop_id,user_id,role) values($1,$2,'staff'),($3,$4,'staff'),($3,$5,'staff')",[realShop.id,preview.id,oldDemo.id,demoId,editorial.id]);
 const [secret]=(await db.query("insert into cham.images(owner_id,mime,bytes,size,secret) values($1,'image/jpeg',$2,4,true) returning id",[ordinaryId,Buffer.from([255,216,255,217])])).rows;
 const admin=await person(adminId),ordinary=await person(ordinaryId),demo=await person(demoId),legacyDemo=await person(fakeDemo),legacyGuest=await person(fakeGuest),lockedPerson=await person(locked),anon=await person();
 assert.equal((await admin.p.goto('/quan-tri')).status(),200);
 // Historical/malformed synthetic roles must not impersonate the editorial
 // team in either public bylines or the admin article header.
 const bylineFixtures=[[adminId,'qa-role-admin','CHẠM','Bài của CHẠM'],[fakeDemo,'qa-role-fake-demo','qa-role-fake-demo','Duyệt bài'],[fakeGuest,'qa-role-fake-guest','qa-role-fake-guest','Duyệt bài'],[locked,'qa-role-locked','qa-role-locked','Duyệt bài']];
 for(const [id,slug,label,heading] of bylineFixtures){
  const [post]=(await db.query("insert into cham.posts(slug,kind,author_id,title,body,status,published_at) values($1,'community',$2,$3,'Local fixture only','published',now()) returning id",[slug,id,'QA '+slug])).rows;
  await db.query("insert into cham.comments(post_id,user_id,body) values($1,$2,$3)",[post.id,id,'QA comment '+slug]);
  assert.equal((await anon.p.goto('/bai/'+slug)).status(),200);
  assert.equal(await anon.p.locator('.au .grow > b').innerText(),label);
  assert.equal(await anon.p.locator('.cm li div p > b').innerText(),label);
  assert.equal((await admin.p.goto('/quan-tri/noi-dung/'+post.id)).status(),200);
  assert.equal(await admin.p.locator('header.bar h1').innerText(),heading);
 }
 const [realEditorial]=(await db.query("select slug from cham.posts where author_id=$1 and status='published' order by slug limit 1",[editorial.id])).rows;
 assert(realEditorial);
 assert.equal((await anon.p.goto('/bai/'+realEditorial.slug)).status(),200);
 assert.equal(await anon.p.locator('.au .grow > b').innerText(),'CHẠM (Demo)');

 for(const x of [ordinary,demo,legacyDemo,legacyGuest])assert.equal((await x.p.goto('/quan-tri')).status(),404);
 await lockedPerson.p.goto('/quan-tri');assert.equal(new URL(lockedPerson.p.url()).pathname,'/dang-nhap');
 for(const x of [legacyDemo,legacyGuest,anon])assert.equal((await x.ctx.request.get('/anh/'+secret.id)).status(),404);
 assert.equal((await admin.ctx.request.get('/anh/'+secret.id)).status(),200);assert.equal((await ordinary.ctx.request.get('/anh/'+secret.id)).status(),200);
 // Existing normal demo login allowed and permitted workshop view works.
 const sign=await person();await sign.p.goto('/dang-nhap?tiep='+encodeURIComponent('/xuong/'+oldDemo.slug));await sign.p.getByLabel('Số điện thoại hoặc email').fill('qa-role-demo@example.invalid');await sign.p.getByLabel('Mật khẩu',{exact:true}).fill(pw);await sign.p.getByRole('button',{name:'Đăng nhập',exact:true}).click();await sign.p.waitForURL('**/xuong/'+oldDemo.slug);assert.equal((await sign.p.goto('/xuong/'+oldDemo.slug)).status(),200);assert.equal((await sign.p.goto('/quan-tri')).status(),404);
 // Actual preview action chooses the shared demo workshop, not real membership.
 await anon.p.goto('/xuong');await anon.p.getByRole('button',{name:'Xem thử khu quản lý'}).first().click();await anon.p.waitForURL('**/xuong/'+oldDemo.slug);const previewCookie=(await anon.ctx.cookies()).find(x=>x.name==='cham_s');assert(previewCookie);assert.equal((await db.query('select user_id from cham.sessions where id=$1',[createHash('sha256').update(previewCookie.value).digest('hex')])).rows[0].user_id,preview.id);assert.equal((await anon.p.goto('/xuong/'+realShop.slug)).status(),404);assert.equal((await anon.p.goto('/quan-tri')).status(),404);
 // The real admin can grant and revoke an ordinary user's role. Capture the
 // real authorized request to replay from malformed legacy identities locally.
 let captured;const ap=admin.p;
 await ap.goto('/quan-tri/nguoi-dung?q=qa-role-target');await ap.getByRole('button',{name:'Sửa',exact:true}).click();
 ap.on('request',r=>{if(!captured&&r.method()==='POST'&&r.headers()['next-action'])captured={headers:r.headers(),body:r.postDataBuffer()};});
 await ap.getByRole('button',{name:'Cho làm quản trị',exact:true}).click();await ap.locator('dialog[open]').last().getByRole('button',{name:'Cho làm quản trị',exact:true}).click();await waitRole(ordinaryId,'admin');assert(captured?.body);
 await ap.goto('/quan-tri/nguoi-dung?q=qa-role-target');await ap.getByRole('button',{name:'Sửa',exact:true}).click();await ap.getByRole('button',{name:'Bỏ quyền quản trị',exact:true}).click();await ap.locator('dialog[open]').last().getByRole('button',{name:'Bỏ quyền quản trị',exact:true}).click();await waitRole(ordinaryId,'user');
 const headers={...captured.headers};for(const k of ['cookie','host','content-length'])delete headers[k];
 for(const x of [legacyDemo,legacyGuest,lockedPerson]){await x.ctx.request.post('/quan-tri/nguoi-dung?q=qa-role-target',{headers,data:captured.body});assert.equal(await role(ordinaryId),'user');}
 // Retarget the known textual local fixture body, not action IDs, to prove the
 // real-admin server guard independently of the hidden grant button.
 const capturedText=captured.body.toString('utf8');assert(capturedText.includes(ordinaryId));
 for(const id of [demoId,preview.id]){await admin.ctx.request.post('/quan-tri/nguoi-dung?q=qa-role-target',{headers,data:Buffer.from(capturedText.replaceAll(ordinaryId,id))});assert.equal(await role(id),'user');}
 await ap.goto('/quan-tri/nguoi-dung?q=qa-role-demo');await ap.getByText('Minh họa',{exact:true}).waitFor();await ap.getByRole('button',{name:'Sửa',exact:true}).click();assert.equal(await ap.getByRole('button',{name:'Cho làm quản trị',exact:true}).count(),0);
 console.log('PASS real-admin admin page/secret image/grant/demote, boundaries for ordinary/demo/guest/locked sessions and direct role action, real-admin prevented from promoting flagged users, actual normal demo sign-in and intended read-only preview.');
}finally{await browser.close();await db.end()}
