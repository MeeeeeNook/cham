import { catalogThumbnail } from '@/lib/catalog-thumbnails';
import { isId } from '@/lib/util';
export const dynamic='force-dynamic';
const missing=()=>new Response('Không có ảnh',{status:404,headers:{'Cache-Control':'no-store'}});
export async function GET(req:Request,{params}:{params:Promise<{product:string;id:string}>}){
  const {product,id}=await params;
  if(!isId(product)||!isId(id))return missing();
  // Recheck current eligibility BEFORE conditional validation. A stale
  // URL or cached ETag cannot open a withdrawn or private image.
  const thumbnail=await catalogThumbnail(product,id);
  if(!thumbnail)return missing();
  const etag='"'+thumbnail.etag+'"';
  const headers={'Content-Type':'image/webp','Cache-Control':'private, max-age=0, must-revalidate','ETag':etag,'Content-Security-Policy':"default-src 'none'",'X-Content-Type-Options':'nosniff'};
  const matches=req.headers.get('if-none-match')?.split(',').some(v=>v.trim()==='*'||v.trim().replace(/^W\//,'')===etag);
  if(matches)return new Response(null,{status:304,headers});
  return new Response(new Uint8Array(thumbnail.bytes),{headers});
}
