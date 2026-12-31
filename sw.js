const CACHE='ummahlight-shell-v26-community-admin-20261231';
const SHELL=['./','./index.html','./enhancements.js','./academy-expansion.js','./exam-academy.js','./exam-bank-expansion.js','./learning-tools.js','./adhan.js','./quran-tutor.js','./quran-tutor-data.js','./quran-tutor.css','./quran-video-campus.js','./quran-video-campus.css','./community.css','./community-market.js','./faith-tools.js','./faith-tools.css','./icon.svg','./icon-192.png','./icon-512.png','./manifest.webmanifest','./data/nawawi40.json','./data/qudsi40.json'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('ummahlight-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin)return;
  if(url.pathname==='/release.json')return;
  if(request.mode==='navigate'){
    event.respondWith(fetch(request,{cache:'no-cache'}).then(response=>{
      if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));}
      return response;
    }).catch(async()=>await caches.match(request)||await caches.match('./index.html')));
    return;
  }
  if(/\.(?:css|js|svg|png|webmanifest|json)$/.test(url.pathname)){
    event.respondWith(fetch(request,{cache:'no-cache'}).then(response=>{
      if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));}
      return response;
    }).catch(()=>caches.match(request).then(hit=>hit||caches.match(request,{ignoreSearch:true}))));
  }
});

self.addEventListener('notificationclick',event=>{
 if(!event.notification.tag?.startsWith('ummah-adhan-'))return;
 event.notification.close();
 event.waitUntil((async()=>{
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const target=new URL('/#prayer',self.location.origin).href;
  const current=clients.find(c=>new URL(c.url).origin===self.location.origin);
  if(current){await current.navigate(target);await current.focus()}else await self.clients.openWindow(target)
 })());
});
