// Fixed, public-domain texts only; no arbitrary URL proxy or downloaded user data.
// Google/University of Michigan historic book scans published by Internet Archive.
const ITEMS={
 '1':'assembliesalhar00alhgoog',
 '2':'assembliesalhar01alhgoog'
};
const MAX=3*1024*1024;
const ERR={'Content-Type':'text/plain;charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export async function onRequestGet({request}){
 const vol=new URL(request.url).searchParams.get('volume'),id=ITEMS[vol];
 if(!id)return new Response('Choose volume 1 or 2.',{status:400,headers:ERR});
 const urls=['https://archive.org/download/'+id+'/'+id+'_djvu.txt','https://archive.org/stream/'+id+'/'+id+'_djvu.txt'];
 for(const url of urls){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
  try{
   const r=await fetch(url,{signal:controller.signal,redirect:'follow',headers:{Accept:'text/plain,application/octet-stream;q=.5'},cf:{cacheEverything:true,cacheTtl:21600}});
   if(!r.ok||!r.body||Number(r.headers.get('content-length')||0)>MAX)continue;
   const type=(r.headers.get('content-type')||'').toLowerCase();if(type&&!/text\/plain|octet-stream|text\/x-/i.test(type))continue;
   const reader=r.body.getReader(),decoder=new TextDecoder();let size=0,text='';
   try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX){await reader.cancel();throw Error('Size limit')}text+=decoder.decode(value,{stream:true})}text+=decoder.decode()}finally{reader.releaseLock()}
   if(text.length<50000||!/(assemblies|har[îií]ri|chenery|steingass)/i.test(text))continue;
   return new Response(text,{headers:{'Content-Type':'text/plain;charset=utf-8','Cache-Control':'public,max-age=86400','X-Content-Type-Options':'nosniff','X-Book-Source':id}});
  }catch{}finally{clearTimeout(timer)}
 }
 return new Response('The historical text source could not be reached. Please try again later.',{status:502,headers:ERR});
}
