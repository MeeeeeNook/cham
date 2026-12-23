'use client';
import { useEffect } from 'react';
import { ARTICLE_READ_STORAGE, ARTICLE_WINDOW_MS, ENGAGED_VIEW_MS, readLocalWindows } from '@/lib/article-engagement';
export function ArticleReadPing({postId}: {postId:string}) {
  useEffect(()=>{
    const nav=navigator as Navigator & {globalPrivacyControl?:boolean;msDoNotTrack?:string};
    const doc=document as Document & {prerendering?:boolean};
    if(nav.doNotTrack==='1'||nav.msDoNotTrack==='1'||nav.globalPrivacyControl||!('IntersectionObserver' in window)||!crypto.randomUUID) return;
    const article=document.querySelector('main.article-page article');
    if(!article) return;
    let inView=false, completed=false, timer:ReturnType<typeof setTimeout>|undefined;
    const send=()=>{
      if(completed||document.visibilityState!=='visible'||doc.prerendering||!inView)return;
      completed=true;
      try{
        const now=Date.now(), windows=readLocalWindows(localStorage.getItem(ARTICLE_READ_STORAGE),now);
        const value=windows[postId]??{token:crypto.randomUUID(),until:now+ARTICLE_WINDOW_MS};
        if(value.sent)return;
        windows[postId]=value; localStorage.setItem(ARTICLE_READ_STORAGE,JSON.stringify(windows));
        void fetch('/api/article-opening',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({postId,token:value.token}),keepalive:true})
          .then(r=>{if(!r.ok)return;const latest=readLocalWindows(localStorage.getItem(ARTICLE_READ_STORAGE),Date.now());if(latest[postId]?.token===value.token){latest[postId].sent=true;localStorage.setItem(ARTICLE_READ_STORAGE,JSON.stringify(latest));}}).catch(()=>{});
      }catch{/* Do not measure when first-party storage is unavailable. */}
    };
    const refresh=()=>{
      clearTimeout(timer);
      if(!completed&&inView&&document.visibilityState==='visible'&&!doc.prerendering) timer=setTimeout(send,ENGAGED_VIEW_MS);
    };
    const observer=new IntersectionObserver(entries=>{inView=!!entries[0]?.isIntersecting;refresh();});
    observer.observe(article);document.addEventListener('visibilitychange',refresh);document.addEventListener('prerenderingchange',refresh);
    return()=>{completed=true;clearTimeout(timer);observer.disconnect();document.removeEventListener('visibilitychange',refresh);document.removeEventListener('prerenderingchange',refresh);};
  },[postId]);
  return null;
}
