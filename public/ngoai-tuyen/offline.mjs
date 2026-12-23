import { OFFLINE_KEY, WORKER, WORKER_SCOPE, clearEntries, readEntries, removeEntry } from './store.mjs';
const words={
 vi:{eyebrow:'Tài liệu lưu trên thiết bị',title:'Bản sao ngoại tuyến',warning:'Bản sao ngoại tuyến, không thể xác minh tính xác thực hay chủ sở hữu hiện tại. Kết nối mạng và quét lại tem gốc để xác minh. Đây không phải hộ chiếu.',help:'Chỉ lưu thông tin mô tả công khai của món đồ, không lưu mã hộ chiếu hay thông tin chủ sở hữu. Bản sao chỉ mở được trong 30 ngày trên thiết bị này. Bản hết hạn được xóa khi mở thư viện.',online:'Đã kết nối mạng. Bản sao vẫn chưa được xác minh lại.',offline:'Không có kết nối mạng.',verify:'Quét tem gốc để xác minh trực tuyến',clear:'Xóa bản sao và bộ nhớ ngoại tuyến',count:'Các bản sao đã lưu',saved:'Đã lưu trên thiết bị lúc',illustrative:'Dữ liệu minh họa, không phải hồ sơ món đồ thật.',craft:'Nghề',materials:'Chất liệu',technique:'Kỹ thuật',remove:'Bỏ bản sao',empty:'Chưa có bản sao nào. Khi có mạng, mở hộ chiếu và chọn Lưu bản sao ngoại tuyến.',removed:'Đã bỏ bản sao.',cleared:'Đã xóa bản sao và bộ nhớ ngoại tuyến.',clearData:'Đã xóa bản sao; không thể xóa bộ nhớ giao diện. Bạn có thể xóa dữ liệu trang trong trình duyệt.',error:'Không thể truy cập bộ nhớ trình duyệt. Kiểm tra quyền lưu trữ.',confirm:'Xóa tất cả bản sao trên thiết bị và gỡ bộ nhớ giao diện ngoại tuyến?',privacy:'Lưu trên trình duyệt này, không đồng bộ tài khoản. Xóa dữ liệu trình duyệt hoặc bật chế độ riêng tư có thể làm mất bản sao. Không hỗ trợ nhận hoặc sang tên khi ngoại tuyến.'},
 en:{eyebrow:'Saved on this device',title:'Offline copies',warning:'Offline copy: current authenticity and ownership cannot be verified. Reconnect and scan the original tag to verify. This is not a passport.',help:'Only public descriptive information is stored, never passport numbers or owner information. Copies can be opened for 30 days on this device. Expired copies are removed when you open this library.',online:'Connected. This copy has not been reverified.',offline:'No network connection.',verify:'Scan the original tag to verify online',clear:'Clear copies and offline cache',count:'Saved copies',saved:'Saved on this device at',illustrative:'Illustrative data, not a record of a real piece.',craft:'Craft',materials:'Materials',technique:'Technique',remove:'Remove copy',empty:'No saved copies. While online, open a passport and choose Save offline copy.',removed:'Copy removed.',cleared:'Copies and offline cache cleared.',clearData:'Copies cleared; the shell cache could not be removed. You can clear site data in browser settings.',error:'Browser storage is unavailable. Check your storage permissions.',confirm:'Clear all copies on this device and remove the offline shell cache?',privacy:'Stored in this browser only, not synced with your account. Clearing browser data or using private browsing may remove copies. Claiming and transferring ownership are unavailable offline.'}
};
let lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'vi';
const by=id=>document.getElementById(id);
let lastMessage='';
function updateConnection(){
  const w=words[lang],online=navigator.onLine;
  by('connection').textContent=online?w.online:w.offline;
  const link=by('verify');link.textContent=w.verify;
  for(const [a,path] of [[link,'/quet'],[document.querySelector('.brand'),'/']]){
    if(online){a.href=path;a.removeAttribute('aria-disabled');a.tabIndex=0;}else{a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.tabIndex=-1;}
  }
}
function message(key){lastMessage=key;by('status').textContent=key?words[lang][key]:'';}
function render(){
  const w=words[lang];document.documentElement.lang=lang;document.title='CHẠM · '+w.title;
  for(const id of ['eyebrow','title','warning','help','clear','count','privacy'])by(id).textContent=w[id];
  by('vi').setAttribute('aria-pressed',String(lang==='vi'));by('en').setAttribute('aria-pressed',String(lang==='en'));
  updateConnection();message(lastMessage);
  const box=by('entries');box.replaceChildren();let list=[];
  try{list=readEntries(localStorage);}catch{message('error');}
  if(!list.length){const p=document.createElement('p');p.className='empty';p.textContent=w.empty;box.append(p);return;}
  const fmt=new Intl.DateTimeFormat(lang==='vi'?'vi-VN':'en-GB',{dateStyle:'medium',timeStyle:'short'});
  for(const entry of list){
    const card=document.createElement('article');card.className='entry';
    const title=document.createElement('h3');title.textContent=entry.item.title[lang];
    const date=document.createElement('p');date.className='meta';date.textContent=w.saved+' '+fmt.format(new Date(entry.savedAt));
    const dl=document.createElement('dl');
    for(const field of ['craft','materials','technique']){
      if(!entry.item[field])continue;
      const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=w[field];dd.textContent=entry.item[field][lang];dl.append(dt,dd);
    }
    const remove=document.createElement('button');remove.type='button';remove.textContent=w.remove;remove.setAttribute('aria-label',w.remove+' '+title.textContent);
    remove.addEventListener('click',()=>{try{removeEntry(localStorage,entry.item);message('removed');render();}catch{message('error');}});
    card.append(title,date);
    if(entry.item.illustrative){const notice=document.createElement('p');notice.className='meta';notice.textContent=w.illustrative;card.append(notice);}
    card.append(dl,remove);box.append(card);
  }
}
function selectLang(next){lang=next;history.replaceState(null,'',location.pathname+'?lang='+lang);render();}
by('vi').addEventListener('click',()=>selectLang('vi'));by('en').addEventListener('click',()=>selectLang('en'));
by('clear').addEventListener('click',async()=>{
  if(!confirm(words[lang].confirm))return;
  try{clearEntries(localStorage);}catch{message('error');return;}
  try{
    for(const key of await caches.keys())if(key.startsWith('cham-offline-shell-'))await caches.delete(key);
    if('serviceWorker' in navigator){
      const reg=await navigator.serviceWorker.getRegistration(WORKER_SCOPE);
      const script=reg?.active?.scriptURL||reg?.waiting?.scriptURL||reg?.installing?.scriptURL;
      if(script&&new URL(script).pathname===WORKER)await reg.unregister();
    }
    message('cleared');
  }catch{message('clearData');}
  render();
});
window.addEventListener('storage',e=>{if(e.key===OFFLINE_KEY||e.key===null)render();});
window.addEventListener('online',updateConnection);window.addEventListener('offline',updateConnection);
render();
