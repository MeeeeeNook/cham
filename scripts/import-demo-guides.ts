// Explicit, non-destructive editorial demo import. Dry run by default; never part of build/seed.
import { dbUrl } from '@/db';
import { readDemoGuideFiles, seedDemoGuides } from '@/lib/demo-guides-import';
import type { DemoGuide } from '@/lib/demo-guides';
async function applyGuides(guides: DemoGuide[]) {
  if (process.env.SEED_DEMO !== '1') throw new Error('Từ chối ghi: cần SEED_DEMO=1.');
  const target = dbUrl();
  if (!target) throw new Error('Thiếu kết nối cơ sở dữ liệu.');
  const url = new URL(target), destination = url.host + url.pathname;
  if (process.env.DEMO_GUIDES_TARGET !== destination) throw new Error('Từ chối ghi: DEMO_GUIDES_TARGET phải khớp host và tên database, không kèm khóa.');
  return seedDemoGuides(guides);
}

async function main() {
  const args = process.argv.slice(2), apply = args.includes('--apply'), files = args.filter(a => a !== '--apply');
  if (!files.length || files.some(a => a.startsWith('--'))) throw new Error('Cách dùng: scripts/import-demo-guides.ts [--apply] tep.json ...');
  const guides = await readDemoGuideFiles(files);
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run (no database)', count: guides.length, guides: guides.map(g => ({ slug: g.slug, title: g.title, sources: g.sources.length })) }, null, 2));
  if (apply) console.log(JSON.stringify(await applyGuides(guides), null, 2));
}
main().then(() => process.exit(0), e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
