import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { ARTICLE_WINDOW_MS, eligibleArticleViewer, expectedArticleOrigin, readLocalWindows, readRequestAllowed, validReadEvent } from '../src/lib/article-engagement';
test('eligible visitor excludes demo, preview, admin, locked and author, not anonymous real visits',()=>{
 const u={id:randomUUID(),demo:false,guest:false,locked:false,role:'user'};
 assert(eligibleArticleViewer(null,null));assert(eligibleArticleViewer(u,null));assert(!eligibleArticleViewer(u,u.id));
 for(const flags of [{demo:true},{guest:true},{locked:true},{role:'admin'}])assert(!eligibleArticleViewer({...u,...flags},null));
});
test('same-origin bounded schema and tracking preference/crawler exclusions',()=>{
 const origin='https://local.example', h=new Headers({origin,'sec-fetch-site':'same-origin','user-agent':'Mozilla/5.0'});
 assert(readRequestAllowed(h,origin));assert(!readRequestAllowed(h,'https://outside.example'));
 for(const [name,value] of [['dnt','1'],['sec-gpc','1'],['sec-fetch-site','cross-site'],['sec-purpose','prefetch'],['purpose','prerender'],['user-agent','ExampleBot']]){
  const x=new Headers(h);x.set(name,value);assert(!readRequestAllowed(x,origin),name);
 }
 assert(!readRequestAllowed(new Headers(),origin));
 const data={postId:randomUUID(),token:randomUUID()};assert(validReadEvent(data));assert(!validReadEvent({...data,extra:'unneeded'}));assert(!validReadEvent({...data,token:'bad'}));
});
test('local per-article tokens are limited, expired entries removed, no cross-article identity',()=>{
 const now=Date.now(),id=randomUUID(),token=randomUUID(),raw={ [id]:{token,until:now+ARTICLE_WINDOW_MS,sent:true},[randomUUID()]:{token:randomUUID(),until:now-1},[randomUUID()]:{token:randomUUID(),until:now+ARTICLE_WINDOW_MS+1},bad:{token,until:now+1} };
 assert.deepEqual(readLocalWindows(JSON.stringify(raw),now),{[id]:{token,until:now+ARTICLE_WINDOW_MS,sent:true}});
 assert.deepEqual(readLocalWindows('broken',now),{});
 const many=Object.fromEntries(Array.from({length:100},()=>[randomUUID(),{token:randomUUID(),until:now+1000}]));
 assert.equal(Object.keys(readLocalWindows(JSON.stringify(many),now)).length,63);
});

test('configured public origin and exact loopback host survive Next internal URL normalization without trusting Origin',()=>{
 const internal='http://localhost:3167/api/article-opening',h=new Headers({host:'127.0.0.1:3167',origin:'http://127.0.0.1:3167'});
 assert.equal(expectedArticleOrigin(h,internal,'http://127.0.0.1:3167'),'http://127.0.0.1:3167');
 assert.equal(expectedArticleOrigin(h,internal),'http://127.0.0.1:3167');
 assert.equal(expectedArticleOrigin(new Headers({host:'outside.invalid',origin:'https://outside.invalid'}),internal,'https://public.example'),null);
 const proxy=new Headers({host:'internal.example', 'x-forwarded-host':'public.example',origin:'https://public.example'});
 assert.equal(expectedArticleOrigin(proxy,internal,'https://public.example'),null);
 assert.equal(expectedArticleOrigin(proxy,internal,'https://public.example',true),'https://public.example');
 assert.equal(expectedArticleOrigin(proxy,internal,'http://public.example',true),null);
 assert(!readRequestAllowed(new Headers({origin:'http://localhost:3167'}),expectedArticleOrigin(h,internal,'http://127.0.0.1:3167')));
});
