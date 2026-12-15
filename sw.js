const CACHE='ummahlight-shell-v5';
const SHELL=['./','./index.html','./style.css','./app.js','./icon.svg','./manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ummahlight-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin||r.headers.has('range'))return;
 // Leave media requests to the browser so streaming and seeking are not intercepted.
 if(r.destination==='audio'||r.destination==='video')return;
 // Release identity must bypass the offline shell and browser cache.
 if(new URL(r.url).pathname==='/release.json'){e.respondWith(fetch(r,{cache:'no-store'}));return;}
 e.respondWith((async()=>{
  try {
   const res=await fetch(r,{cache:'no-cache'});
   if(r.mode!=='navigate'&&/\.(css|js|svg|webmanifest|png)$/i.test(new URL(r.url).pathname)&&/text\/html/i.test(res.headers.get('content-type')||''))throw new Error('Unexpected HTML asset response');
   if(res.ok&&res.status!==206&&(r.mode==='navigate'||/\.(css|js|svg|webmanifest|png)$/.test(new URL(r.url).pathname))){
    try{const c=await caches.open(CACHE);await c.put(r,res.clone())}catch{}
   }
   if(res.status>=500||res.status===404){
    const cached=await (await caches.open(CACHE)).match(r);
    if(cached)return cached;
   }
   return res;
  }catch{
   const current=await caches.open(CACHE);
   const hit=await current.match(r);
   if(hit)return hit;
   if(r.mode==='navigate')return (await current.match('./index.html'))||Response.error();
   return Response.error();
  }
 })());
});
