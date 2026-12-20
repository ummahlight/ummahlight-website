// UmmahLight community: same-origin Pages Function, private D1 data, moderated publication.
const MAX_BODY = 7 * 1024 * 1024;
const MAX_IMAGE = 500 * 1024;
const MAX_VIDEO = 4 * 1024 * 1024;
const MAX_PRODUCTS=12,MAX_FILES=16;
const CHUNK = 512 * 1024;
const CATEGORIES = ['Food & groceries','Fashion & modest wear','Books & education','Health & beauty','Home & lifestyle','Agriculture & livestock','Technology & services','Skills & tutoring','Other'];
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS community_members (id TEXT PRIMARY KEY, created TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, country TEXT NOT NULL, city TEXT NOT NULL, joined_year TEXT NOT NULL, language TEXT NOT NULL, interests TEXT NOT NULL, suggestion TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS market_portfolios (id TEXT PRIMARY KEY, created TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('pending','approved','rejected','withdrawn')), email TEXT NOT NULL, payload TEXT NOT NULL, receipt_hash TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS market_state_created ON market_portfolios(state,created DESC)`,
  `CREATE TABLE IF NOT EXISTS market_media (id TEXT PRIMARY KEY, portfolio_id TEXT NOT NULL REFERENCES market_portfolios(id) ON DELETE CASCADE, mime TEXT NOT NULL, size INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS market_media_portfolio ON market_media(portfolio_id)`,
  `CREATE TABLE IF NOT EXISTS market_media_chunks (media_id TEXT NOT NULL REFERENCES market_media(id) ON DELETE CASCADE, pos INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY(media_id,pos))`,
  `CREATE TABLE IF NOT EXISTS community_rate (key TEXT PRIMARY KEY, day TEXT NOT NULL, count INTEGER NOT NULL)`
];
class Fault extends Error { constructor(status,message){super(message);this.status=status;} }
const requireValue=(condition,message,status=400)=>{if(!condition)throw new Fault(status,message)};
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const random=(n=16)=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async value=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const stmt=(db,sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
const all=async(db,sql,...args)=>(await stmt(db,sql,...args).all()).results;
const first=(db,sql,...args)=>stmt(db,sql,...args).first();
const run=(db,sql,...args)=>stmt(db,sql,...args).run();
const field=(v,label,max=120,required=true)=>{requireValue(typeof v==='string'||(!required&&v==null),label+' is invalid.');const s=(v||'').normalize('NFC').trim();requireValue((!required||s.length>0)&&s.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s),label+' is missing or too long.');return s;};
const email=(v,label,required=true)=>{const s=field(v,label,254,required);requireValue(!s||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),label+' is invalid.');return s.toLowerCase();};
const country=v=>{const s=field(v,'Country',2);requireValue(/^[A-Z]{2}$/.test(s),'Choose a country.');return s;};
const tokenConfigured=env=>typeof env.COMMUNITY_ADMIN_TOKEN==='string'&&env.COMMUNITY_ADMIN_TOKEN.length>=32;
async function admin(request,env){
  const auth=request.headers.get('Authorization')||'';
  if(!tokenConfigured(env)||!auth.startsWith('Bearer ')||auth.length>600)return false;
  const [a,b]=await Promise.all([digest(auth.slice(7)),digest(env.COMMUNITY_ADMIN_TOKEN)]);
  let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}
function origin(request){requireValue(request.headers.get('Origin')===new URL(request.url).origin,'Submit from UmmahLight directly.',403);}
async function rate(db,request,env,kind,limit){
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  const day=new Date().toISOString().slice(0,10);
  const key=await digest(env.COMMUNITY_ADMIN_TOKEN+'|'+day+'|'+kind+'|'+ip);
  const result=await run(db,`INSERT INTO community_rate(key,day,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=count+1 WHERE count<?`,key,day,limit);
  requireValue(result.meta.changes>0,'Submission limit reached. Please try again tomorrow.',429);
}
async function bytes(request,max){
  const declared=Number(request.headers.get('Content-Length')||0);
  requireValue(declared<=max,'Upload is too large.',413);
  requireValue(request.body,'A request body is required.');
  const reader=request.body.getReader();let length=0;const chunks=[];
  try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();throw new Fault(413,'Upload is too large.');}chunks.push(value);}}
  finally{reader.releaseLock();}
  const out=new Uint8Array(length);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength;}return out;
}
async function readJson(request,max=16000){
  requireValue((request.headers.get('Content-Type')||'').startsWith('application/json'),'JSON request required.',415);
  try{return JSON.parse(new TextDecoder().decode(await bytes(request,max)));}catch(e){if(e instanceof Fault)throw e;throw new Fault(400,'Invalid submission.');}
}
function youtube(v){
  const s=field(v,'YouTube video',500,false);if(!s)return '';
  let u;try{u=new URL(s);}catch{throw new Fault(400,'Enter a valid YouTube video link.');}
  requireValue(u.protocol==='https:','Use an HTTPS YouTube link.');
  const id=u.hostname==='youtu.be'?u.pathname.slice(1):['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)?(u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|embed)\/([\w-]{11})$/)?.[1]):'';
  requireValue(id&&/^[\w-]{11}$/.test(id),'Enter a direct YouTube video or Shorts link.');return id;
}
function isFile(v){return v&&typeof v==='object'&&typeof v.arrayBuffer==='function'&&v.size>0;}
async function upload(file,kind,portfolio,statements,db){
  if(!isFile(file))return null;
  const isImage=kind==='image';
  const allowed=isImage?['image/jpeg','image/png','image/webp']:['video/mp4','video/webm'];
  requireValue(allowed.includes(file.type),'Unsupported file type. Use JPEG, PNG, WebP, MP4 or WebM.');
  requireValue(file.size<=(isImage?MAX_IMAGE:MAX_VIDEO),isImage?'Each photo must be 500 KB or less.':'Video must be 4 MB or less.',413);
  const content=new Uint8Array(await file.arrayBuffer());
  const signature=String.fromCharCode(...content.slice(0,16));
  const valid=file.type==='image/jpeg'?content[0]===255&&content[1]===216&&content[2]===255:
    file.type==='image/png'?content[0]===137&&signature.slice(1,4)==='PNG':
    file.type==='image/webp'?signature.startsWith('RIFF')&&signature.slice(8,12)==='WEBP':
    file.type==='video/mp4'?signature.slice(4,8)==='ftyp':
    content[0]===26&&content[1]===69&&content[2]===223&&content[3]===163;
  requireValue(valid,'The file does not match its declared type.');
  const id=random();statements.push(stmt(db,'INSERT INTO market_media(id,portfolio_id,mime,size) VALUES(?,?,?,?)',id,portfolio,file.type,content.byteLength));
  for(let i=0;i<content.byteLength;i+=CHUNK)statements.push(stmt(db,'INSERT INTO market_media_chunks(media_id,pos,data) VALUES(?,?,?)',id,i/CHUNK,content.slice(i,i+CHUNK).buffer));
  return {id,size:content.byteLength};
}
function parseProduct(p){
  requireValue(p&&typeof p==='object','Invalid product.');
  const price=field(p.price,'Price',24,false);
  const currency=field(p.currency,'Currency',3,false);
  requireValue(!price||(/^\d{1,9}(?:\.\d{1,2})?$/.test(price)&&/^[A-Z]{3}$/.test(currency)),'Use a valid price and currency or leave both blank.');
  const category=field(p.category,'Category',60);requireValue(CATEGORIES.includes(category),'Choose a valid category.');
  const fulfillment=field(p.fulfillment,'Fulfilment',30);requireValue(['Pickup','Delivery','Both','Ask seller'].includes(fulfillment),'Choose a fulfilment option.');
  return {name:field(p.name,'Product name',100),description:field(p.description,'Product description',800,false),category,price,currency:price?currency:'',fulfillment,youtube:youtube(p.youtube),photos:[],video:null};
}
async function submitMarket(request,db,env){
  requireValue((request.headers.get('content-type')||'').startsWith('multipart/form-data'), 'Form submission required.',415);
  const raw=await bytes(request,MAX_BODY);
  let form,body;try{form=await new Response(raw,{headers:{'Content-Type':request.headers.get('content-type')}}).formData();body=JSON.parse(form.get('portfolio'));}catch{throw new Fault(400,'Invalid portfolio form.');}
  requireValue(body&&typeof body==='object'&&body.consent===true&&body.adult===true&&!body.website,'Confirm public listing consent and adult eligibility.');
  requireValue(Array.isArray(body.products)&&body.products.length>=1&&body.products.length<=MAX_PRODUCTS,'Add one to twelve products.');
  const privateEmail=email(body.email,'Private email');
  const publicEmail=email(body.publicEmail,'Public business email',false);
  const whatsapp=field(body.whatsapp,'Public WhatsApp number',20,false).replace(/[\s()+-]/g,'');
  requireValue(!whatsapp||/^\d{7,15}$/.test(whatsapp),'Use a valid international WhatsApp number.');
  requireValue(publicEmail||whatsapp,'Provide at least one public business contact.');
  const payload={business:field(body.business,'Business name',100),country:country(body.country),owner:field(body.owner,'Public owner name',120,false),city:field(body.city,'City or region',100,false),address:field(body.address,'Public business address',200,false),about:field(body.about,'About your business',600,false),publicEmail,whatsapp,products:body.products.map(parseProduct)};
  const retry=body.submissionId!==undefined||body.submissionKey!==undefined;
  requireValue(!retry||(/^[a-f0-9]{32}$/.test(body.submissionId||'')&&/^[a-f0-9]{64}$/.test(body.submissionKey||'')),'Invalid registration request. Reload and try again.');
  const id=retry?body.submissionId:random(),receipt=retry?body.submissionKey:random(32),created=new Date().toISOString(),hash=await digest(receipt),statements=[];
  const prior=async()=>{const existing=await first(db,'SELECT id,state,receipt_hash FROM market_portfolios WHERE id=?',id);if(!existing)return null;requireValue(existing.receipt_hash===hash,'Registration reference conflict. Reload and try again.',409);return json({id,receipt:id+'.'+receipt,state:existing.state},200);};
  if(retry){const response=await prior();if(response)return response;}
  let total=0,files=0;
  for(let i=0;i<payload.products.length;i++){
    const product=payload.products[i];
    for(let j=0;j<2;j++){
      const m=await upload(form.get('photo-'+i+'-'+j),'image',id,statements,db);
      if(m){total+=m.size;files++;product.photos.push(m.id);}
    }
    const v=await upload(form.get('video-'+i),'video',id,statements,db);
    if(v){requireValue(!product.youtube,'Choose an uploaded video or YouTube link, not both.');total+=v.size;files++;product.video=v.id;}
  }
  requireValue(total<=6*1024*1024,'Total media must be 6 MB or less.',413);
  requireValue(files<=MAX_FILES,'Choose up to 16 uploaded files per business, or use video links.',413);
  await rate(db,request,env,'market-valid',15);
  try{await db.batch([stmt(db,'INSERT INTO market_portfolios(id,created,state,email,payload,receipt_hash) VALUES(?,?,?,?,?,?)',id,created,'pending',privateEmail,JSON.stringify(payload),hash),...statements]);}
  catch(err){if(retry){const response=await prior();if(response)return response;}throw err;}
  return json({id,receipt: id+'.'+receipt,state:'pending'},201);
}
async function submitMember(request,db){
  const p=await readJson(request);requireValue(p&&typeof p==='object'&&p.consent===true&&p.adult===true&&!p.website,'Confirm membership privacy consent and adult eligibility.');
  const year=field(p.joinedYear,'Year joined',12);requireValue(year==='new'||year==='unsure'||(/^\d{4}$/.test(year)&&Number(year)>=1990&&Number(year)<=new Date().getUTCFullYear()),'Choose an approximate joining year.');
  const values=[random(),new Date().toISOString(),field(p.name,'Full name',120),email(p.email,'Email'),country(p.country),field(p.city,'City or region',100,false),year,field(p.language,'Preferred language',80),field(p.interests,'Interests',300,false),field(p.suggestion,'Suggestions',2000,false)];
  await run(db,'INSERT INTO community_members(id,created,name,email,country,city,joined_year,language,interests,suggestion) VALUES(?,?,?,?,?,?,?,?,?,?)',...values);
  return json({id:values[0],state:'received'},201);
}
async function receipt(request,db,withdraw){
  const body=await readJson(request,1000);const code=typeof body?.receipt==='string'?body.receipt:'';
  requireValue(/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(code),'Enter your complete private portfolio code.');
  const [id,key]=code.split('.');const hash=await digest(key);
  const row=await first(db,'SELECT id, state, created FROM market_portfolios WHERE id=? AND receipt_hash=?',id,hash);
  requireValue(row,'Portfolio not found.',404);
  if(withdraw&&row.state!=='withdrawn'){
    await db.batch([stmt(db,'DELETE FROM market_media_chunks WHERE media_id IN (SELECT id FROM market_media WHERE portfolio_id=?)',id),stmt(db,'DELETE FROM market_media WHERE portfolio_id=?',id),stmt(db,"UPDATE market_portfolios SET state='withdrawn',email='',payload='{}' WHERE id=? AND receipt_hash=?",id,hash)]);
    row.state='withdrawn';
  }
  return json(row);
}
async function getMedia(request,db,env,id){
  requireValue(/^[a-f0-9]{32}$/.test(id),'Recording not found.',404);
  const row=await first(db,'SELECT m.mime,m.size,p.state FROM market_media m JOIN market_portfolios p ON p.id=m.portfolio_id WHERE m.id=?',id);
  requireValue(row&&(row.state==='approved'||(row.state==='pending'&&await admin(request,env))),'Recording not found.',404);
  let start=0,end=row.size-1,partial=false;
  const range=request.headers.get('Range');
  if(range){
    const m=range.match(/^bytes=(\d*)-(\d*)$/);
    if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+row.size}});
    if(!m[1])start=Math.max(0,row.size-Number(m[2]));else{start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=row.size)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+row.size}});
    partial=true;
  }
  const out=new Uint8Array(end-start+1);
  const firstChunk=Math.floor(start/CHUNK),lastChunk=Math.floor(end/CHUNK);
  const records=await all(db,'SELECT pos,data FROM market_media_chunks WHERE media_id=? AND pos BETWEEN ? AND ? ORDER BY pos',id,firstChunk,lastChunk);
  let filled=0;for(const record of records){const a=new Uint8Array(record.data),base=record.pos*CHUNK;const from=Math.max(0,start-base),to=Math.min(a.byteLength,end-base+1);out.set(a.subarray(from,to),filled);filled+=to-from;}
  requireValue(filled===out.byteLength,'Media unavailable.',503);
  return new Response(out,{status:partial?206:200,headers:{...headers,'Content-Type':row.mime,'Content-Length':String(out.byteLength),'Accept-Ranges':'bytes',...(partial?{'Content-Range':`bytes ${start}-${end}/${row.size}`}:{})}});
}
export async function onRequest({request,env}){
  const path=new URL(request.url).pathname.replace(/^\/api\/community\/?/,'').replace(/\/$/,'');
  const db=env.COMMUNITY_DB,method=request.method;
  try{
    if(path==='health'&&method==='GET'){
      if(!db||!tokenConfigured(env))return json({ready:false},503);
      try{await first(db,'SELECT COUNT(*) AS total FROM community_members');await first(db,'SELECT COUNT(*) AS total FROM market_portfolios');return json({ready:true});}catch{return json({ready:false},503);}
    }
    requireValue(db&&tokenConfigured(env),'Community database is not yet activated.',503);
    if(method==='POST')origin(request);
    if(path.startsWith('admin/')){
      requireValue(await admin(request,env),'Administrator access required.',401);
      if(path==='admin/setup'&&method==='POST'){await db.batch(SCHEMA.map(s=>db.prepare(s)));return json({ready:true});}
      if(path==='admin/queue'&&method==='GET'){
        const url=new URL(request.url),offset=Math.max(0,Math.min(100000,Number.parseInt(url.searchParams.get('offset')||'0',10)||0)),search=field(url.searchParams.get('q'),'Search',100,false).toLowerCase();
        const filter=search?" AND (instr(lower(coalesce(json_extract(payload,'$.business'),'')),?)>0 OR instr(lower(coalesce(json_extract(payload,'$.owner'),'')),?)>0 OR instr(lower(coalesce(json_extract(payload,'$.city'),'')),?)>0)":"",params=search?[search,search,search]:[];
        const pending=await all(db,"SELECT id,created,email,payload FROM market_portfolios WHERE state='pending'"+filter+" ORDER BY created,id LIMIT 51 OFFSET ?",...params,offset);
        const published=await all(db,"SELECT id,created,email,json_extract(payload,'$.business') AS business,json_extract(payload,'$.owner') AS owner,json_extract(payload,'$.country') AS country,json_extract(payload,'$.city') AS city FROM market_portfolios WHERE state='approved'"+filter+" ORDER BY created DESC,id LIMIT 51 OFFSET ?",...params,offset);
        const counts={pending:(await first(db,"SELECT COUNT(*) AS total FROM market_portfolios WHERE state='pending'"+filter,...params)).total,published:(await first(db,"SELECT COUNT(*) AS total FROM market_portfolios WHERE state='approved'"+filter,...params)).total};
        return json({pending:pending.slice(0,50).map(p=>({...p,payload:JSON.parse(p.payload)})),published:published.slice(0,50),counts,next:pending.length>50||published.length>50,members:await all(db,'SELECT id,created,name,email,country,city,joined_year,language,interests,suggestion FROM community_members ORDER BY created DESC LIMIT 100')});
      }
      if(path==='admin/moderate'&&method==='POST'){
        const p=await readJson(request);requireValue(/^[a-f0-9]{32}$/.test(p?.id||'')&&['approved','rejected'].includes(p.state),'Invalid moderation action.');
        const row=await first(db,"SELECT id FROM market_portfolios WHERE id=? AND state='pending'",p.id);requireValue(row,'Pending listing not found.',404);
        if(p.state==='rejected'){await db.batch([stmt(db,"UPDATE market_portfolios SET state='rejected',email='',payload='{}' WHERE id=? AND state='pending'",p.id),stmt(db,"DELETE FROM market_media_chunks WHERE media_id IN (SELECT m.id FROM market_media m JOIN market_portfolios p ON m.portfolio_id=p.id WHERE p.id=? AND p.state='rejected')",p.id),stmt(db,"DELETE FROM market_media WHERE portfolio_id=? AND EXISTS(SELECT 1 FROM market_portfolios WHERE id=? AND state='rejected')",p.id,p.id)]);}else{await run(db,"UPDATE market_portfolios SET state='approved' WHERE id=? AND state='pending'",p.id);}
        return json({ok:true});
      }
      if(path==='admin/unpublish'&&method==='POST'){
        const p=await readJson(request);requireValue(/^[a-f0-9]{32}$/.test(p?.id||''),'Invalid portfolio ID.');
        await db.batch([stmt(db,"UPDATE market_portfolios SET state='withdrawn',email='',payload='{}' WHERE id=? AND state='approved'",p.id),stmt(db,"DELETE FROM market_media_chunks WHERE media_id IN (SELECT m.id FROM market_media m JOIN market_portfolios p ON m.portfolio_id=p.id WHERE p.id=? AND p.state='withdrawn')",p.id),stmt(db,"DELETE FROM market_media WHERE portfolio_id=? AND EXISTS(SELECT 1 FROM market_portfolios WHERE id=? AND state='withdrawn')",p.id,p.id)]);
        return json({ok:true});
      }
      if(path==='admin/members/delete'&&method==='POST'){const p=await readJson(request);requireValue(/^[a-f0-9]{32}$/.test(p?.id||''),'Invalid member ID.');await run(db,'DELETE FROM community_members WHERE id=?',p.id);return json({ok:true});}
      throw new Fault(404,'Unknown administrator route.');
    }
    if(path==='market'&&method==='GET'){
      const url=new URL(request.url);const offset=Math.max(0,Math.min(10000,Number.parseInt(url.searchParams.get('offset')||'0',10)||0));
      const search=field(url.searchParams.get('q'),'Search',100,false).toLowerCase(), location=field(url.searchParams.get('country'),'Country',2,false), category=field(url.searchParams.get('category'),'Category',60,false);
      const conditions=["state='approved'"],params=[];
      if(location){requireValue(/^[A-Z]{2}$/.test(location),'Invalid country.');conditions.push("json_extract(payload,'$.country')=?");params.push(location);}
      if(category){requireValue(CATEGORIES.includes(category),'Invalid category.');conditions.push("EXISTS(SELECT 1 FROM json_each(payload,'$.products') WHERE json_extract(value,'$.category')=?)");params.push(category);}
      if(search){conditions.push("instr(lower(payload),?)>0");params.push(search);}
      const total=(await first(db,'SELECT COUNT(*) AS total FROM market_portfolios WHERE '+conditions.join(' AND '),...params)).total;
      params.push(offset);
      const rows=await all(db,"SELECT id,created,payload FROM market_portfolios WHERE "+conditions.join(' AND ')+" ORDER BY created DESC LIMIT 26 OFFSET ?",...params);
      return json({portfolios:rows.slice(0,25).map(r=>({id:r.id,created:r.created,...JSON.parse(r.payload)})),next:rows.length>25?offset+25:null,total});
    }
    if(path.startsWith('media/')&&method==='GET')return await getMedia(request,db,env,path.slice(6));
    if(path==='members'&&method==='POST'){await rate(db,request,env,'member',5);return await submitMember(request,db);}
    if(path==='market'&&method==='POST'){await rate(db,request,env,'market-attempt',50);return await submitMarket(request,db,env);}
    if((path==='receipt'||path==='withdraw')&&method==='POST'){await rate(db,request,env,'receipt',20);return await receipt(request,db,path==='withdraw');}
    return json({error:'Not found.'},404);
  }catch(err){if(err instanceof Fault)return json({error:err.message},err.status);console.error('community request failed',path,err?.name);return json({error:'The community service could not complete that request. Please try again later.'},503);}
}
