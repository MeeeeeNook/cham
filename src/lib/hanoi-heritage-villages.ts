import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { db, settings, villages } from '@/db';
import { allowHanoiHeritageVillages, HANOI_HERITAGE_MARKER, parseHanoiHeritageVillages } from './hanoi-heritage-data';

/** A new atomic, one-time source-only release. Existing rows stay untouched,
 * including owner edits or a different existing slug with the same name.
 * The marker prevents deleted records returning automatically on rebuild. */
export async function seedHanoiHeritageVillages() {
  if (!allowHanoiHeritageVillages(process.env)) return 0;
  const raw: unknown = JSON.parse(await readFile(join(process.cwd(),'docs','villages','verified-hanoi-heritage-villages.json'),'utf8'));
  const rows = parseHanoiHeritageVillages(raw);
  return db.transaction(async tx => {
    const [mark] = await tx.insert(settings).values({ key: HANOI_HERITAGE_MARKER, value: new Date().toISOString() }).onConflictDoNothing().returning();
    if (!mark) return 0;
    const existing = await tx.select({ slug:villages.slug, name:villages.name, province:villages.province }).from(villages);
    const todo = rows.filter(e => !existing.some(v => v.slug === e.slug || (v.name === e.name && v.province === e.province)));
    if (!todo.length) return 0;
    return (await tx.insert(villages).values(todo.map(e => ({ slug:e.slug, name:e.name, province:e.province, craft:e.craft,
      about:e.summary[0]+'\n\n'+e.about[0]+'\n\nĐịa bàn: '+e.ward+'.',
      aboutEn:e.summary[1]+'\n\n'+e.about[1]+'\n\nArea (Vietnamese locality name): '+e.ward+'.',
    }))).onConflictDoNothing({target:villages.slug}).returning({id:villages.id})).length;
  });
}
