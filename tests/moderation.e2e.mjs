/** Local-only actual admin two-tab flow with fixture seller edits (SQL in same isolated DB). */
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import pg from 'pg';
const base=process.env.BASE;
assert.equal(new URL(base).hostname,'127.0.0.1');
const url=new URL(process.env.DATABASE_URL);assert(url.hostname==='127.0.0.1'&&url.port==='5489'&&url.pathname==='/cham_moderation_test');
const c=new pg.Client({connectionString:url.href});await c.connect();
const get=async (table,slug)=>(await c.query('select * from cham.'+table+' where slug=$1',[slug])).rows[0];
const counts=async()=>[(await c.query('select count(*)::int n from cham.audits')).rows[0].n,(await c.query('select count(*)::int n from cham.notifications')).rows[0].n];
const browser=await chromium.launch({executablePath:process.env.CHROME||undefined});
try{
 const ctx=await browser.newContext({baseURL:base,viewport:{width:1280,height:900}});
 await ctx.addCookies([{name:'cham_s',value:'moderation-local-browser-fixture',url:base},{name:'cham_l',value:'vi',url:base}]);
 const a=await ctx.newPage(),b=await ctx.newPage();const errors=[];for(const p of [a,b])p.on('pageerror',e=>errors.push(String(e)));
 const scenarios=[
   {table:'workshops',slug:'qa-review-browser',route:'co-so',edit:"update cham.workshops set pending='{\"name\":\"QA edit B browser\"}'::jsonb where id=$1",button:'Đồng ý, đưa lên trang',field:'name',before:'QA original browser',after:'QA edit B browser'},
   {table:'products',slug:'qa-review-product-browser',route:'san-pham',edit:"update cham.products set name='QA product B browser' where id=$1",button:'Duyệt và đăng',field:'status',before:'pending',after:'active'},
   {table:'posts',slug:'qa-review-post-browser',route:'noi-dung',edit:"update cham.posts set body='QA updated B browser' where id=$1",button:'Duyệt và đăng',field:'status',before:'pending',after:'published'},
 ];
 for(const s of scenarios){
  const row=await get(s.table,s.slug),path='/quan-tri/'+s.route+'/'+row.id;
  assert.equal((await a.goto(path)).status(),200);assert.equal(await a.getByRole('button',{name:s.button,exact:true}).count(),1);
  // Seller's edit commits, fresh admin tab sees B, old tab still submits A.
  await c.query(s.edit,[row.id]);assert.equal((await b.goto(path)).status(),200);
  const before=await counts();
  await a.getByRole('button',{name:s.button,exact:true}).click();
  await a.locator('.msg.err').filter({hasText:'Hồ sơ vừa thay đổi hoặc đã được xử lý'}).waitFor();
  assert.equal((await get(s.table,s.slug))[s.field],s.before);
  assert.deepEqual(await counts(),before,'stale action must not audit or notify');
  await b.getByRole('button',{name:s.button,exact:true}).click();
  await b.getByRole('button',{name:s.button,exact:true}).waitFor({state:'hidden'});
  await b.reload();
  assert.equal((await get(s.table,s.slug))[s.field],s.after);
  const after=await counts();assert.equal(after[0],before[0]+1);assert(after[1]>before[1]);
  console.log('PASS actual admin old tab rejected/no audit+notification, fresh tab approved:',s.table);
 }
 assert.deepEqual(errors,[]);await ctx.close();
}finally{await browser.close();await c.end();}
