import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { and, eq, inArray } from 'drizzle-orm';
import { db, images, posts, settings, villages, workshops } from '@/db';
import { SHOPS } from './demo-data';
import { POSTS } from './demo-posts';
import { allowDemoAddition } from './demo-seed-policy';
import { slugify } from './util';

export const LEGACY_EDITORIAL_CORRECTION_MARKER = 'demo_legacy_editorial_corrections_20261224_v2';
const COVERS = {
  'lua-to-tam-hay-vai-hoa-hoc-nam-cach-thu-ngay-tai-quay':'van-2.jpg',
  'mua-gom-thu-cong-nhin-chan-go-mieng-hoi-lo':'ran-2.jpg',
  'chon-gio-may-dung-duoc-muoi-nam':'gio-2.jpg',
  'tan-chau-mua-mac-nua-di-xem-lua-den':'nau-2.jpg',
  'nua-ngay-o-ha-thai-can-mot-manh-vo-trung':'bia-son.jpg',
  'ban-biet-lang-nghe-nao-chua-ai-nhac-toi':'bia-lua.jpg',
  'nua-buoi-o-lang-lua-van-phuc':'b-det.jpg',
} as const;
type Fields = Pick<typeof posts.$inferSelect,'title'|'titleEn'|'excerpt'|'excerptEn'|'body'|'bodyEn'|'tags'>;
type Correction = { slug:keyof typeof COVERS; scope:'legacy'; kind:typeof posts.$inferSelect.kind; craft:string; village:string|null; featured:boolean; cover:string; before:Fields; after:Fields; sources:string[] };
const exact = (a:Fields,b:Fields) => a.title===b.title && a.titleEn===b.titleEn && a.excerpt===b.excerpt && a.excerptEn===b.excerptEn && a.body===b.body && a.bodyEn===b.bodyEn && JSON.stringify(a.tags)===JSON.stringify(b.tags);
export async function readLegacyEditorialCorrections(): Promise<Correction[]> {
  const data=JSON.parse(await readFile(join(process.cwd(),'docs','demo-legacy-editorial-corrections.json'),'utf8')) as Correction[];
  if(!Array.isArray(data)||data.length!==Object.keys(COVERS).length||new Set(data.map(c=>c.slug)).size!==data.length||data.some(c=>{
    const p=POSTS.find(p=>!p.shop&&slugify(p.title[0])===c.slug);
    return !Object.hasOwn(COVERS,c.slug)||c.scope!=='legacy'||!p||!c.before||!c.after||c.cover!==COVERS[c.slug]||p.cover!==c.cover||
      p.kind!==c.kind||p.craft!==c.craft||(p.village??null)!==c.village||!!p.featured!==c.featured||
      c.before.title!==c.after.title||c.before.titleEn!==c.after.titleEn||JSON.stringify(c.before.tags)!==JSON.stringify(c.after.tags)||exact(c.before,c.after)||
      !exact(c.after,{title:p.title[0],titleEn:p.title[1],excerpt:p.excerpt[0],excerptEn:p.excerpt[1],body:p.body[0],bodyEn:p.body[1],tags:p.tags});
  }))throw new Error('Invalid fixed legacy editorial correction list.');
  return data;
}

/** Second, independent one-shot repair. The first marker and existing edited or deleted posts are never touched. */
export async function applyLegacyEditorialCorrections() {
  if(!allowDemoAddition(process.env,'SEED_DEMO_LEGACY_EDITORIAL_CORRECTIONS'))return {updated:[],skipped:[],disabled:true};
  const list=await readLegacyEditorialCorrections();
  const covers=new Map(await Promise.all(list.map(async c=>[c.slug,await readFile(join(process.cwd(),'public','mau',c.cover))] as const)));
  return db.transaction(async tx=>{
    const [base]=await tx.select({key:settings.key}).from(settings).where(eq(settings.key,'demo_4')).for('share');
    const [shop]=await tx.select({id:workshops.id}).from(workshops).where(and(eq(workshops.demo,true),inArray(workshops.slug,SHOPS.map(s=>slugify(s.name))))).limit(1).for('share');
    if(!base||!shop)return {updated:[],skipped:list.map(x=>x.slug),disabled:false};
    const [mark]=await tx.insert(settings).values({key:LEGACY_EDITORIAL_CORRECTION_MARKER,value:new Date().toISOString()}).onConflictDoNothing().returning();
    if(!mark)return {updated:[],skipped:list.map(x=>x.slug),disabled:false};
    const updated:string[]=[],skipped:string[]=[];
    for(const c of list){
      const [p]=await tx.select().from(posts).where(eq(posts.slug,c.slug)).for('update');
      const [v]=c.village?await tx.select({id:villages.id}).from(villages).where(eq(villages.slug,c.village)):[];
      const expectedVillage=c.village?v?.id:null;
      if(!p||p.authorId!==null||p.demo!==false||p.workshopId!==null||p.status!=='published'||!p.publishedAt||p.reviewNote!==null||
        p.kind!==c.kind||p.craft!==c.craft||p.featured!==c.featured||p.villageId!==expectedVillage||p.updatedAt.getTime()!==p.createdAt.getTime()||
        p.publishedAt.getTime()!==p.createdAt.getTime()||!exact(p,c.before)){skipped.push(c.slug);continue;}
      const [cover]=p.coverId?await tx.select().from(images).where(eq(images.id,p.coverId)).for('share'):[];
      const expected=covers.get(c.slug)!;
      // As in release v1, legacy remotely stored cover requires exact original metadata and all untouched row fields; never contact remote storage.
      if(!cover||cover.ownerId!==null||cover.secret||cover.mime!=='image/jpeg'||cover.size!==expected.byteLength||(cover.bytes&&!cover.bytes.equals(expected))){
        skipped.push(c.slug);continue;
      }
      await tx.update(posts).set({body:c.after.body,bodyEn:c.after.bodyEn,excerpt:c.after.excerpt,excerptEn:c.after.excerptEn,updatedAt:new Date()}).where(eq(posts.id,p.id));
      updated.push(c.slug);
    }
    return {updated,skipped,disabled:false};
  });
}
