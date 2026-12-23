import { getUser } from '@/lib/auth';
import { hit } from '@/lib/limit';
import { expectedArticleOrigin, readRequestAllowed, validReadEvent } from '@/lib/article-engagement';
import { registerArticleOpening } from '@/lib/article-engagement-db';
const none = () => new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}});
async function boundedBody(req: Request) {
  if (!req.body || !req.headers.get('content-type')?.startsWith('application/json')) return null;
  if (Number(req.headers.get('content-length') ?? 0)>512) return null;
  const reader=req.body.getReader(), decoder=new TextDecoder();
  let n=0, text='';
  try {
    for(;;) {
      const {value,done}=await reader.read(); if(done) break;
      n+=value.byteLength; if(n>512){await reader.cancel();return null;}
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } catch {return null;} finally {reader.releaseLock();}
}
export async function POST(req: Request) {
  const canonical=process.env.SITE_URL || (process.env.VERCEL_ENV==='production' && process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined);
  if (!readRequestAllowed(req.headers,expectedArticleOrigin(req.headers,req.url,canonical,process.env.VERCEL==='1'))) return none();
  const data=await boundedBody(req);
  if (!validReadEvent(data)) return none();
  // One global short-window abuse cap, no IP/UA/account keys stored.
  if (!(await hit('article-opening:v1:global',3000,60))) return none();
  await registerArticleOpening(data.postId,data.token,await getUser());
  return none();
}
