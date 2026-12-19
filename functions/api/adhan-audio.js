// Limited same-origin delivery for visitor-initiated offline saves.
// Only the fixed public MAWAQIT adhan catalog is available, never arbitrary URLs.
const VOICES=new Set(['adhan-maquah','adhan-madina','adhan-egypt','adhan-quds','adhan-algeria','adhan-afassy']);
export async function onRequestGet({request}){
 const id=new URL(request.url).searchParams.get('voice')||'';
 const base=id.endsWith('-fajr')?id.slice(0,-5):id;
 if(!VOICES.has(base)||![base,base+'-fajr'].includes(id))return new Response('Unknown recording',{status:404});
 try{
  const upstream=await fetch('https://cdn.mawaqit.net/audio/'+id+'.mp3',{headers:{Accept:'audio/mpeg, audio/*;q=0.9'},redirect:'follow'});
  const type=upstream.headers.get('content-type')||'';
  const size=Number(upstream.headers.get('content-length'));
  if(upstream.status!==200||!/(audio|octet-stream|mpeg)/i.test(type)||size>25*1024*1024)return new Response('Recording unavailable',{status:502});
  return new Response(upstream.body,{headers:{'Content-Type':'audio/mpeg','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response('Recording unavailable',{status:502})}
}
