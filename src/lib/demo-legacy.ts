import 'server-only';
import { eq, inArray } from 'drizzle-orm';
import { db, settings, users, workshops } from '@/db';
import { SHOPS } from './demo-data';
import { slugify } from './util';

/** Recognize only the exact original admin-created demo fixture. No row is changed. */
export async function recognizeManualDemo() {
  if (process.env.VERCEL_ENV === 'preview') return false;
  const slugs = SHOPS.map(s=>slugify(s.name));
  const identities = [
    { email:'coso@cham.test', name:'Nguyễn Thị Hiền', guest:false },
    { email:'khach@cham.test', name:'Trần Minh Khoa', guest:false },
    { email:'xemthu@cham.test', name:'Khách xem thử', guest:true },
  ];
  return db.transaction(async tx=>{
    const tags=await tx.select({key:settings.key}).from(settings).where(inArray(settings.key,['demo_4','demo_seeded'])).for('update');
    if(tags.some(x=>x.key==='demo_4')) return true;
    if(tags.length) return false; // Previous automatic fixture marker missing; do not reconstruct it.
    const people=await tx.select().from(users).where(inArray(users.email,identities.map(x=>x.email))).for('update');
    if(people.length!==3 || !identities.every(want=>people.some(p=>p.email===want.email&&p.name===want.name&&p.demo&&p.role==='user'&&p.guest===want.guest))) return false;
    const owner=people.find(p=>p.email===identities[0].email)!;
    const shops=await tx.select({slug:workshops.slug,demo:workshops.demo,ownerId:workshops.ownerId}).from(workshops).where(inArray(workshops.slug,slugs)).for('update');
    if(shops.length!==slugs.length || !shops.every(w=>w.demo&&w.ownerId===owner.id)) return false;
    await tx.insert(settings).values({key:'demo_4',value:'recognized-manual-demo-v4'}).onConflictDoNothing();
    return true;
  });
}
