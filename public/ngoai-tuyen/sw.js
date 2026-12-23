/* A deliberately isolated, static-only offline shell. Never intercept passport or auth/admin traffic.
   Bump shell version together with store.mjs whenever shell contents change. */
const CACHE = 'cham-offline-shell-v2';
const DIR = '/ngoai-tuyen/';
const FILES = new Map([
  [DIR+'index.html','text/html'], [DIR+'offline.css','text/css'], [DIR+'offline.mjs','javascript'], [DIR+'store.mjs','javascript']
]);
const key = path => new URL(path,self.location.origin).href;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    for(const [path,mime] of FILES){
      // A cached response must be the public static file itself, not a redirect or session-dependent page.
      const response=await fetch(key(path),{credentials:'omit',cache:'reload',redirect:'error'});
      const content=response.headers.get('content-type')||'';
      if(response.status!==200||response.redirected||!content.includes(mime))throw new Error('Offline shell unavailable');
      await cache.put(key(path),response);
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('cham-offline-shell-')&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||!FILES.has(url.pathname))return;
  // No arbitrary query strings or URLs become cache keys. Language is UI-only.
  if(url.search && !(url.pathname===DIR+'index.html'&&/^\?lang=(vi|en)$/.test(url.search)))return;
  event.respondWith((async()=>{
    const cached=await caches.match(key(url.pathname),{cacheName:CACHE});
    return cached||fetch(key(url.pathname),{credentials:'omit',redirect:'error'});
  })());
});
