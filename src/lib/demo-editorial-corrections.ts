import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { and, eq, inArray } from 'drizzle-orm';
import { db, images, posts, settings, users, villages, workshops } from '@/db';
import { SHOPS } from './demo-data';
import { DEMO_GUIDE_AUTHOR } from './demo-guides';
import { allowDemoAddition } from './demo-seed-policy';
import { slugify } from './util';

export const EDITORIAL_CORRECTION_MARKER = 'demo_editorial_corrections_20261224_v1';
const SCOPES = {
  'hanoi-chuong-quat-dong':'guide',
  'tim-hieu-nghe-nhuom-cham':'guide',
  'cham-demo-doc-ho-chieu-can-than':'community',
  'phan-biet-gom-ve-tay-va-gom-in':'guide',
  'chon-qua-cuoi-thu-cong':'guide',
  'ha-giang-lung-tam':'guide',
  'doc-tem-cham-so-nao-la-gi':'legacy',
} as const;
type Fields = Pick<typeof posts.$inferSelect,'title'|'titleEn'|'excerpt'|'excerptEn'|'body'|'bodyEn'|'tags'>;
type Correction = { slug:keyof typeof SCOPES; scope:typeof SCOPES[keyof typeof SCOPES]; kind:typeof posts.$inferSelect.kind; craft:string; village:string|null; featured:boolean; before:Fields; after:Fields };
const exact = (a:Fields,b:Fields) => a.title===b.title && a.titleEn===b.titleEn && a.excerpt===b.excerpt && a.excerptEn===b.excerptEn && a.body===b.body && a.bodyEn===b.bodyEn && JSON.stringify(a.tags)===JSON.stringify(b.tags);
export async function readEditorialCorrections(): Promise<Correction[]> {
  const data = JSON.parse(await readFile(join(process.cwd(),'docs','demo-editorial-corrections.json'),'utf8')) as Correction[];
  if (!Array.isArray(data) || data.length !== Object.keys(SCOPES).length || new Set(data.map(x=>x.slug)).size !== data.length ||
    data.some(x=>!Object.hasOwn(SCOPES,x.slug) || SCOPES[x.slug]!==x.scope || !x.before || !x.after ||
      x.before.title !==x.after.title || x.before.titleEn!==x.after.titleEn || JSON.stringify(x.before.tags)!==JSON.stringify(x.after.tags) || exact(x.before,x.after)))
    throw new Error('Invalid fixed editorial correction list.');
  return data;
}

/** Repair only untouched rows from the fixed editorial releases; no inserts or deletes of posts/images. */
export async function applyEditorialCorrections() {
  if (!allowDemoAddition(process.env,'SEED_DEMO_EDITORIAL_CORRECTIONS')) return {updated:[],skipped:[],disabled:true};
  const list=await readEditorialCorrections();
  const covers = new Map(await Promise.all(list.filter(c=>c.scope!=='community').map(async c=>[c.slug,await readFile(join(process.cwd(),'public','mau',c.scope==='legacy'?'chuong-2.jpg':`demo-guides/${c.slug}.jpg`))] as const)));
  return db.transaction(async tx=>{
    const [base]=await tx.select({key:settings.key}).from(settings).where(eq(settings.key,'demo_4')).for('share');
    const [shop]=await tx.select({id:workshops.id}).from(workshops).where(and(eq(workshops.demo,true),inArray(workshops.slug,SHOPS.map(s=>slugify(s.name))))).limit(1).for('share');
    if(!base||!shop) return {updated:[],skipped:list.map(x=>x.slug),disabled:false};
    const [mark]=await tx.insert(settings).values({key:EDITORIAL_CORRECTION_MARKER,value:new Date().toISOString()}).onConflictDoNothing().returning();
    if(!mark)return {updated:[],skipped:list.map(x=>x.slug),disabled:false};
    const [author]=await tx.select().from(users).where(eq(users.email,DEMO_GUIDE_AUTHOR.email)).for('share');
    const authorId=author?.locked&&author.demo&&author.guest&&author.role==='user'&&author.name===DEMO_GUIDE_AUTHOR.name?author.id:null;
    const updated:string[]=[],skipped:string[]=[];
    for(const c of list){
      // Appropriate release markers are necessary for canonical owned editorial rows.
      const release=c.scope==='community'?'demo_community_20261224_v1':c.scope==='guide'?'demo_guides_20261224_v1':'demo_4';
      const [originalRelease]=await tx.select({key:settings.key}).from(settings).where(eq(settings.key,release)).for('share');
      const [p]=await tx.select().from(posts).where(eq(posts.slug,c.slug)).for('update');
      const [v]=c.village?await tx.select({id:villages.id}).from(villages).where(eq(villages.slug,c.village)):[];
      const expectedVillage=c.village?v?.id:null;
      const owned=c.scope==='legacy'?p?.authorId===null&&p.demo===false:p?.authorId===authorId&&!!authorId&&p.demo===true;
      // updatedAt must retain the seed timestamp; ordinary public view counts do not modify it.
      if(!originalRelease||!p||!owned||p.workshopId!==null||p.status!=='published'||!p.publishedAt||p.reviewNote!==null||p.kind!==c.kind||p.craft!==c.craft||
        p.featured!==c.featured||p.villageId!==expectedVillage||p.updatedAt.getTime()!==p.createdAt.getTime()||!exact(p,c.before)){
        skipped.push(c.slug);continue;
      }
      if(c.scope==='legacy'&&p.publishedAt.getTime()!==p.createdAt.getTime()){skipped.push(c.slug);continue;}
      if(c.scope==='community'){
        if(p.coverId!==null){skipped.push(c.slug);continue;}
      } else {
        const [cover]=p.coverId?await tx.select().from(images).where(eq(images.id,p.coverId)).for('share'):[];
        const expected=covers.get(c.slug)!;
        const correctOwner=c.scope==='legacy'?cover?.ownerId===null:cover?.ownerId===authorId;
        // Old legacy demo desk images may be in R2: verify the original file size, null owner, MIME, public flag,
        // and all original textual/metadata fields without contacting external storage. New guides use DB bytes.
        if(!cover||!correctOwner||cover.secret||cover.mime!=='image/jpeg'||cover.size!==expected.byteLength||
          (cover.bytes?!cover.bytes.equals(expected):c.scope!=='legacy')){skipped.push(c.slug);continue;}
      }
      await tx.update(posts).set({body:c.after.body,bodyEn:c.after.bodyEn,excerpt:c.after.excerpt,excerptEn:c.after.excerptEn,updatedAt:new Date()}).where(eq(posts.id,p.id));
      updated.push(c.slug);
    }
    return {updated,skipped,disabled:false};
  });
}
