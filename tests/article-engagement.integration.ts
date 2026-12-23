/** Disposable local DB only; no live account/analytics access. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { desc, eq, sql } from 'drizzle-orm';
import { articleReadWindows, comments, db, dbUrl, posts, reactions, users, workshops } from '@/db';
import { articlePopularity, eligiblePublicLikes, eligiblePublicComments, registerArticleOpening } from '@/lib/article-engagement-db';
const dsn=new URL(dbUrl()||'http://invalid');assert.equal(dsn.hostname,'127.0.0.1');assert.equal(dsn.pathname,'/cham_article_engagement_test');
async function main(){
 const [owner,reader,demo,guest,admin]=await db.insert(users).values([
  {name:'QA author',email:'engagement-author@example.invalid',passwordHash:'local-only'},
  {name:'QA reader',email:'engagement-reader@example.invalid',passwordHash:'local-only'},
  {name:'QA demo',email:'engagement-demo@example.invalid',passwordHash:'local-only',demo:true},
  {name:'QA preview',email:'engagement-preview@example.invalid',passwordHash:'local-only',guest:true,demo:true},
  {name:'QA admin',email:'engagement-admin@example.invalid',passwordHash:'local-only',role:'admin' as const},
 ]).returning();
 const [demoShop]=await db.insert(workshops).values({name:'Demo QA shop',slug:'qa-engagement-shop',ownerId:demo.id,craft:'gom',address:'Fixture',province:'Hà Nội',phone:'0900000000',status:'approved',demo:true}).returning();
 const mk=async(slug:string,values:Partial<typeof posts.$inferInsert>={})=>(await db.insert(posts).values({title:slug,titleEn:slug,slug,kind:'guide',authorId:owner.id,body:'QA local article',bodyEn:'QA local article',status:'published',publishedAt:new Date(),views:987,...values}).returning())[0];
 const real=await mk('qa-metrics-real'), later=await mk('qa-metrics-newest',{publishedAt:new Date(Date.now()+1000)}), fake=await mk('qa-metrics-demo',{demo:true,views:100000}), demoWorkshopArticle=await mk('qa-metrics-demo-shop',{workshopId:demoShop.id}), hidden=await mk('qa-metrics-hidden',{status:'hidden'});
 // No qualified signal: legacy count does not impact rank; newest fallback.
 const ranked=async()=>db.query.posts.findMany({where:sql`${posts.status}='published'`,orderBy:[desc(articlePopularity),desc(posts.publishedAt)]});
 assert.equal((await ranked())[0].id,later.id);
 const token=randomUUID();const results=await Promise.all(Array.from({length:10},()=>registerArticleOpening(real.id,token,null)));assert.equal(results.filter(Boolean).length,1);
 for(const u of [owner,demo,guest,admin])assert.equal(await registerArticleOpening(real.id,randomUUID(),u),false);
 for(const p of [fake,demoWorkshopArticle,hidden])assert.equal(await registerArticleOpening(p.id,randomUUID(),reader),false);
 assert(await registerArticleOpening(real.id,randomUUID(),reader));
 assert.equal((await db.query.posts.findFirst({where:eq(posts.id,real.id)}))?.qualifiedEngagedViews,2);
 assert.equal((await db.query.posts.findFirst({where:eq(posts.id,real.id)}))?.views,987);
 assert.equal((await db.query.posts.findFirst({where:eq(posts.id,fake.id)}))?.views,100000);
 const rows=await db.select().from(articleReadWindows);assert.equal(rows.length,2);assert(rows.every(x=>x.digest.length===64&&x.digest!==token&&!('userId' in x)));
 await db.update(articleReadWindows).set({expiresAt:new Date(Date.now()-1)});
 assert(await registerArticleOpening(real.id,token,null));assert.equal((await db.select().from(articleReadWindows)).length,1);
 for(const kind of ['like','save'] as const) for(const u of [owner,reader,demo,guest,admin])await db.insert(reactions).values({postId:later.id,userId:u.id,kind});
 for(const u of [owner,demo,guest,admin])await db.insert(comments).values({postId:later.id,userId:u.id,body:'QA ignored'});
 await db.insert(comments).values({postId:later.id,userId:reader.id,body:'QA hidden',hidden:true});
 const score=async(id:string)=>(await db.select({s:articlePopularity}).from(posts).where(eq(posts.id,id)))[0].s;
 assert.equal(await score(real.id),3);
 assert.equal(await score(later.id),3,'Only one eligible Helpful; no saves/hidden/demo/author/admin');
 await db.insert(comments).values({postId:later.id,userId:reader.id,body:'QA eligible visible'});
 assert.equal(await score(later.id),7);
 const [likeOnly]=await db.select({n:eligiblePublicLikes}).from(posts).where(eq(posts.id,later.id));
 const [commentOnly]=await db.select({n:eligiblePublicComments}).from(posts).where(eq(posts.id,later.id));
 assert.equal(likeOnly.n,1,'standalone article Helpful SELECT correlates to outer post id');
 assert.equal(commentOnly.n,1,'standalone article visible comment SELECT correlates to outer post id');
 assert.equal(await score(fake.id),0);assert.equal(await score(demoWorkshopArticle.id),0);
 assert.equal((await ranked())[0].id,later.id);
 console.log('PASS concurrent same-token once; legacy preserved, expiry purged, demo/preview/admin/author/hidden ignored; rank excludes private saves and hidden/demo comments; newest fallback.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
