// Explicit operator tool: not run automatically for real content.
import { precomputeCatalogThumbnails } from '@/lib/precompute-thumbnails';
import { isId } from '@/lib/util';
const args=process.argv.slice(2);
const limit=Number(args.find(a=>a.startsWith('--limit='))?.slice(8)??'40');
const after=args.find(a=>a.startsWith('--after='))?.slice(8);
if(args.some(a=>a!=='--apply'&&!a.startsWith('--limit=')&&!a.startsWith('--after='))||after&&!isId(after))throw new Error('Usage: npm run db:thumbnails -- [--limit=40] [--after=UUID] [--apply]');
precomputeCatalogThumbnails({limit,after,apply:args.includes('--apply')}).then(r=>{console.log(JSON.stringify({mode:args.includes('--apply')?'apply':'preview',...r}));process.exit(0)},e=>{console.error(e instanceof Error?e.message:'Thumbnail operation failed');process.exit(1)});
