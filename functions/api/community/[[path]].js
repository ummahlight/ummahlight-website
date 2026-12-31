// UmmahLight community: same-origin Pages Function, private D1 data, moderated publication.
const MAX_BODY = 7 * 1024 * 1024;
const MAX_IMAGE = 500 * 1024;
const MAX_VIDEO = 4 * 1024 * 1024;
const MAX_PRODUCTS=12,MAX_FILES=16;
const MAX_DIRECT_VIDEO=100*1024*1024, MAX_BUSINESS_MEDIA=160*1024*1024, MAX_MARKET_MEDIA=280*1024*1024;
const UPLOAD_SCHEMA=`CREATE TABLE IF NOT EXISTS market_uploads (id TEXT PRIMARY KEY REFERENCES market_media(id) ON DELETE CASCADE,portfolio_id TEXT NOT NULL,product_index INTEGER NOT NULL,slot TEXT NOT NULL,created TEXT NOT NULL,UNIQUE(portfolio_id,product_index,slot))`;
const CHUNK = 512 * 1024;
const TRANSFER_PART=8*CHUNK;
const CATEGORIES = ['Food & groceries','Fashion & modest wear','Books & education','Health & beauty','Home & lifestyle','Agriculture & livestock','Technology & services','Skills & tutoring','Other'];
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS community_members (id TEXT PRIMARY KEY, created TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, country TEXT NOT NULL, city TEXT NOT NULL, joined_year TEXT NOT NULL, language TEXT NOT NULL, interests TEXT NOT NULL, suggestion TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS market_portfolios (id TEXT PRIMARY KEY, created TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('pending','approved','rejected','withdrawn')), email TEXT NOT NULL, payload TEXT NOT NULL, receipt_hash TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS market_state_created ON market_portfolios(state,created DESC)`,
  `CREATE TABLE IF NOT EXISTS market_media (id TEXT PRIMARY KEY, portfolio_id TEXT NOT NULL REFERENCES market_portfolios(id) ON DELETE CASCADE, mime TEXT NOT NULL, size INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS market_media_portfolio ON market_media(portfolio_id)`,
  `CREATE TABLE IF NOT EXISTS market_media_chunks (media_id TEXT NOT NULL REFERENCES market_media(id) ON DELETE CASCADE, pos INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY(media_id,pos))`,
  `CREATE TABLE IF NOT EXISTS community_rate (key TEXT PRIMARY KEY, day TEXT NOT NULL, count INTEGER NOT NULL)`,UPLOAD_SCHEMA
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
  requireValue(Array.isArray(body.products)&&body.products.length<=MAX_PRODUCTS,'Add up to twelve products.');
  const privateEmail=email(body.email,'Private email',false);
  const publicEmail=email(body.publicEmail,'Public business email',false);
  const whatsapp=field(body.whatsapp,'Public WhatsApp number',20,false).replace(/[\s()+-]/g,'');
  requireValue(!whatsapp||/^\d{7,15}$/.test(whatsapp),'Use a valid international WhatsApp number.');
  const category=field(body.category,'Business category',60,false);requireValue(!category||CATEGORIES.includes(category),'Choose a valid business category.');
  const phone=field(body.phone,'Public business phone',20,false).replace(/[\s()+-]/g,'');
  requireValue(!phone||/^\d{7,15}$/.test(phone),'Use a valid international business phone number.');
  const selfPublished=body.publishNow===true;
  const payload={category,phone,selfPublished,business:field(body.business,'Business name',100),country:body.country?country(body.country):'',owner:field(body.owner,'Public owner name',120,false),city:field(body.city,'City or region',100,false),address:field(body.address,'Public business address',200,false),about:field(body.about,'About your business',600,false),publicEmail,whatsapp,products:body.products.map(parseProduct)};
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
  if(total){const reserved=await first(db,'SELECT coalesce(SUM(size),0) AS total FROM market_media');requireValue(reserved.total+total<=MAX_MARKET_MEDIA,'The free media store is currently full; submit without uploads or use a YouTube link.',507);}
  await rate(db,request,env,'market-valid',15);
  try{await db.batch([stmt(db,'INSERT INTO market_portfolios(id,created,state,email,payload,receipt_hash) VALUES(?,?,?,?,?,?)',id,created,selfPublished?'approved':'pending',privateEmail,JSON.stringify(payload),hash),...statements]);}
  catch(err){if(retry){const response=await prior();if(response)return response;}throw err;}
  return json({id,receipt: id+'.'+receipt,state:selfPublished?'approved':'pending'},201);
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
async function publishOwn(request,db){
  const body=await readJson(request,1000);requireValue(body?.consent===true,'Confirm that your selected business details and media may be published immediately.');
  const code=typeof body.receipt==='string'?body.receipt:'';
  requireValue(/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(code),'Enter your complete private portfolio code.');
  const [id,key]=code.split('.'),hash=await digest(key);
  const row=await first(db,'SELECT id,state FROM market_portfolios WHERE id=? AND receipt_hash=?',id,hash);
  requireValue(row&&['pending','approved'].includes(row.state),'An active portfolio was not found.',404);
  if(row.state==='approved')return json({id,state:'approved'});
  await initUploads(db);await purgeOldUploads(db);
  const result=await run(db,"UPDATE market_portfolios SET state='approved',payload=json_set(payload,'$.selfPublished',json('true')) WHERE id=? AND receipt_hash=? AND state='pending' AND NOT EXISTS(SELECT 1 FROM market_uploads WHERE portfolio_id=?)",id,hash,id);
  requireValue(result.meta.changes===1,'Media is still uploading or the listing status has changed. Try again shortly.',409);
  return json({id,state:'approved'});
}
const editable=owner=>owner.state==='pending'||(owner.state==='approved'&&owner.payload.selfPublished===true);
const editableSql="(state='pending' OR (state='approved' AND json_extract(payload,'$.selfPublished')=1))";
const isId=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
async function seller(request,db){
  const code=request.headers.get('X-Portfolio-Receipt')||'';
  requireValue(/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(code),'Private portfolio receipt required.',401);
  const [id,key]=code.split('.');
  const row=await first(db,'SELECT id,state,payload FROM market_portfolios WHERE id=? AND receipt_hash=?',id,await digest(key));
  requireValue(row,'Portfolio not found.',404);return {...row,payload:JSON.parse(row.payload)};
}
function mediaReferenced(p,id){return (p.products||[]).some(x=>x.video===id||(x.photos||[]).includes(id));}
function validMediaPrefix(type,content){
  const signature=String.fromCharCode(...content.slice(0,16));
  if(type==='image/jpeg')return content[0]===255&&content[1]===216&&content[2]===255;
  if(type==='image/png')return content[0]===137&&signature.slice(1,4)==='PNG';
  if(type==='image/webp')return signature.startsWith('RIFF')&&signature.slice(8,12)==='WEBP';
  if(type==='video/mp4'||type==='video/quicktime')return signature.slice(4,8)==='ftyp'||(type==='video/quicktime'&&['moov','mdat','wide','free'].includes(signature.slice(4,8)));
  return type==='video/webm'&&content[0]===26&&content[1]===69&&content[2]===223&&content[3]===163;
}
async function initUploads(db){await run(db,UPLOAD_SCHEMA);}
async function purgeOldUploads(db){
  const cutoff=new Date(Date.now()-24*60*60*1000).toISOString();
  // Only incomplete temporary uploads expire; submitted business information and completed media stay intact.
  await db.batch([
    stmt(db,'DELETE FROM market_media_chunks WHERE media_id IN (SELECT id FROM market_uploads WHERE created<?)',cutoff),
    stmt(db,'DELETE FROM market_media WHERE id IN (SELECT id FROM market_uploads WHERE created<?)',cutoff),
    stmt(db,'DELETE FROM market_uploads WHERE created<?',cutoff)
  ]);
}
async function beginMedia(request,db,env){
  const owner=await seller(request,db),p=await readJson(request,2000);
  requireValue(editable(owner),'This listing is no longer accepting media. Contact the foundation.',409);
  requireValue(isId(p?.id)&&Number.isInteger(p.product)&&owner.payload.products?.[p.product]&&['photo1','photo2','video'].includes(p.slot),'Invalid product or media selection.');
  const video=p.slot==='video',allowed=video?['video/mp4','video/webm','video/quicktime']:['image/jpeg','image/png','image/webp'];
  requireValue(allowed.includes(p.mime),'Choose a supported photo or MP4, MOV or WebM video.');
  requireValue(Number.isSafeInteger(p.size)&&p.size>0&&p.size<=(video?MAX_DIRECT_VIDEO:MAX_IMAGE),video?'This video is larger than the direct-upload capacity. Add its YouTube link instead.':'Photo too large.',413);
  await initUploads(db);await purgeOldUploads(db);
  if(mediaReferenced(owner.payload,p.id))return json({id:p.id,done:true,chunk:TRANSFER_PART});
  const existing=await first(db,'SELECT u.id,u.product_index,u.slot,m.mime,m.size FROM market_uploads u JOIN market_media m ON u.id=m.id WHERE u.id=? AND u.portfolio_id=?',p.id,owner.id);
  if(existing){requireValue(existing.product_index===p.product&&existing.slot===p.slot&&existing.mime===p.mime&&existing.size===p.size,'Upload reference conflict.',409);return json({id:p.id,chunk:TRANSFER_PART});}
  const item=owner.payload.products[p.product];
  requireValue(video?!item.video&&!item.youtube:(item.photos||[]).length<2,'This product already has media in that slot.',409);
  const active=await first(db,'SELECT id FROM market_uploads WHERE portfolio_id=? AND product_index=? AND slot=?',owner.id,p.product,p.slot);
  requireValue(!active,'An upload for this product is still in progress. Try again shortly.',409);
  await rate(db,request,env,'media-begin',60);
  // Reserve bytes atomically. Keep headroom below the free database's maximum size.
  const out=await db.batch([
    stmt(db,`INSERT INTO market_media(id,portfolio_id,mime,size) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM market_portfolios WHERE id=? AND ${editableSql}) AND (SELECT coalesce(SUM(size),0) FROM market_media) + ? <= ? AND (SELECT coalesce(SUM(size),0) FROM market_media WHERE portfolio_id=?) + ? <= ?`,p.id,owner.id,p.mime,p.size,owner.id,p.size,MAX_MARKET_MEDIA,owner.id,p.size,MAX_BUSINESS_MEDIA),
    stmt(db,'INSERT INTO market_uploads(id,portfolio_id,product_index,slot,created) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM market_media WHERE id=? AND portfolio_id=?)',p.id,owner.id,p.product,p.slot,new Date().toISOString(),p.id,owner.id)
  ]);
  requireValue(out[0].meta.changes===1,'Direct-upload storage is temporarily full. Your registration is saved; use a YouTube link for large videos.',507);
  return json({id:p.id,chunk:TRANSFER_PART},201);
}
async function getStaged(db,owner,id){
  requireValue(isId(id),'Invalid media reference.');
  const row=await first(db,'SELECT u.*,m.mime,m.size FROM market_uploads u JOIN market_media m ON m.id=u.id WHERE u.id=? AND u.portfolio_id=?',id,owner.id);
  requireValue(row,'Upload not found or expired.',404);return row;
}
async function addChunk(request,db,id,pos){
  const owner=await seller(request,db);requireValue(editable(owner),'This listing is no longer accepting media.',409);
  const upload=await getStaged(db,owner,id);
  const parts=Math.ceil(upload.size/TRANSFER_PART);
  requireValue(Number.isInteger(pos)&&pos>=0&&pos<parts,'Invalid video part.');
  const expected=Math.min(TRANSFER_PART,upload.size-pos*TRANSFER_PART),content=await bytes(request,TRANSFER_PART);
  requireValue(content.length===expected,'Upload part was incomplete. Retry this part.');
  requireValue(pos!==0||validMediaPrefix(upload.mime,content),'The selected file is not a supported video or photo.');
  // Store 512 KiB rows in a bounded batch; re-sending a transfer part is idempotent.
  const firstPos=pos*(TRANSFER_PART/CHUNK),statements=[];
  for(let i=0;i<content.length;i+=CHUNK)statements.push(stmt(db,`INSERT INTO market_media_chunks(media_id,pos,data) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM market_uploads u JOIN market_portfolios p ON p.id=u.portfolio_id WHERE u.id=? AND (p.state='pending' OR (p.state='approved' AND json_extract(p.payload,'$.selfPublished')=1))) ON CONFLICT(media_id,pos) DO NOTHING`,id,firstPos+i/CHUNK,content.slice(i,i+CHUNK).buffer,id));
  const results=await db.batch(statements);
  if(results.some(x=>!x.meta.changes)){const saved=await first(db,'SELECT COUNT(*) AS total FROM market_media_chunks WHERE media_id=? AND pos>=? AND pos<?',id,firstPos,firstPos+statements.length);requireValue(saved.total===statements.length,'Upload is no longer available.',409);}
  return json({ok:true,part:pos});
}
async function finishMedia(request,db,id){
  const owner=await seller(request,db);
  if(mediaReferenced(owner.payload,id))return json({ok:true,id});
  requireValue(editable(owner),'This listing is no longer accepting media.',409);
  const upload=await getStaged(db,owner,id);
  const count=await first(db,'SELECT COUNT(*) AS parts,coalesce(SUM(length(data)),0) AS size FROM market_media_chunks WHERE media_id=?',id);
  requireValue(count.parts===Math.ceil(upload.size/CHUNK)&&count.size===upload.size,'The upload is incomplete. Please retry.',409);
  const path='$.products['+upload.product_index+']'+(upload.slot==='video'?'.video':'.photos[#]');
  const expression=upload.slot==='video'?'json_set':'json_insert';
  const results=await db.batch([
    stmt(db,`UPDATE market_portfolios SET payload=${expression}(payload,?,?) WHERE id=? AND ${editableSql} AND EXISTS(SELECT 1 FROM market_uploads WHERE id=? AND portfolio_id=?)`,path,id,owner.id,id,owner.id),
    stmt(db,'DELETE FROM market_uploads WHERE id=? AND portfolio_id=? AND EXISTS(SELECT 1 FROM market_portfolios WHERE id=? AND instr(payload,?)>0)',id,owner.id,owner.id,id)
  ]);
  requireValue(results[0].meta.changes===1,'The listing was updated during upload. Contact the foundation.',409);
  return json({ok:true,id});
}
async function cancelMedia(request,db,id){
  const owner=await seller(request,db);if(mediaReferenced(owner.payload,id))return json({ok:true,completed:true});
  const upload=await getStaged(db,owner,id);
  await db.batch([
    stmt(db,'DELETE FROM market_media_chunks WHERE media_id=? AND EXISTS(SELECT 1 FROM market_uploads WHERE id=? AND portfolio_id=?)',id,id,owner.id),
    stmt(db,'DELETE FROM market_media WHERE id=? AND portfolio_id=? AND EXISTS(SELECT 1 FROM market_uploads WHERE id=? AND portfolio_id=?)',id,owner.id,id,owner.id),
    stmt(db,'DELETE FROM market_uploads WHERE id=? AND portfolio_id=?',id,owner.id)
  ]);
  return json({ok:true});
}
async function getMedia(request,db,env,id){
  requireValue(/^[a-f0-9]{32}$/.test(id),'Recording not found.',404);
  const row=await first(db,'SELECT m.mime,m.size,p.state,p.payload FROM market_media m JOIN market_portfolios p ON p.id=m.portfolio_id WHERE m.id=?',id);
  requireValue(row&&mediaReferenced(JSON.parse(row.payload),id)&&(row.state==='approved'||(row.state==='pending'&&await admin(request,env))),'Recording not found.',404);
  let start=0,end=row.size-1,partial=false;
  const range=request.headers.get('Range');
  if(range){
    const m=range.match(/^bytes=(\d*)-(\d*)$/);
    if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+row.size}});
    if(!m[1])start=Math.max(0,row.size-Number(m[2]));else{start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=row.size)return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+row.size}});
    partial=true;
  }
  // Read at most 4 MiB at a time, allowing large videos and byte-range playback without holding the whole video in memory.
  const firstChunk=Math.floor(start/CHUNK),lastChunk=Math.floor(end/CHUNK);
  let next=firstChunk;
  const stream=new ReadableStream({
    async pull(controller){
      if(next>lastChunk){controller.close();return;}
      const fromChunk=next,toChunk=Math.min(lastChunk,next+7);
      const records=await all(db,'SELECT pos,data FROM market_media_chunks WHERE media_id=? AND pos BETWEEN ? AND ? ORDER BY pos',id,fromChunk,toChunk);
      if(records.length!==toChunk-fromChunk+1){controller.error(new Error('Media unavailable.'));return;}
      for(const record of records){const a=new Uint8Array(record.data),base=record.pos*CHUNK;const from=Math.max(0,start-base),to=Math.min(a.byteLength,end-base+1);controller.enqueue(a.subarray(from,to));}
      next=toChunk+1;if(next>lastChunk)controller.close();
    }
  });
  return new Response(stream,{status:partial?206:200,headers:{...headers,'Content-Type':row.mime,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes',...(partial?{'Content-Range':`bytes ${start}-${end}/${row.size}`}:{})}});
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
        const filter=search?" AND (instr(lower(coalesce(json_extract(payload,'$.business'),'')),?)>0 OR instr(lower(coalesce(json_extract(payload,'$.owner'),'')),?)>0 OR instr(lower(coalesce(json_extract(payload,'$.city'),'')),?)>0 OR instr(lower(email),?)>0)":"",params=search?[search,search,search,search]:[];
        const pending=await all(db,"SELECT id,created,email,payload FROM market_portfolios WHERE state='pending'"+filter+" ORDER BY created,id LIMIT 51 OFFSET ?",...params,offset);
        const published=await all(db,"SELECT id,created,email,json_extract(payload,'$.business') AS business,json_extract(payload,'$.owner') AS owner,json_extract(payload,'$.country') AS country,json_extract(payload,'$.city') AS city, json_extract(payload,'$.selfPublished') AS selfPublished FROM market_portfolios WHERE state='approved'"+filter+" ORDER BY created DESC,id LIMIT 51 OFFSET ?",...params,offset);
        const memberFilter=search?" WHERE (instr(lower(name),?)>0 OR instr(lower(email),?)>0 OR instr(lower(city),?)>0 OR instr(lower(country),?)>0)":"",memberParams=search?[search,search,search,search]:[];
        const members=await all(db,'SELECT id,created,name,email,country,city,joined_year,language,interests,suggestion FROM community_members'+memberFilter+' ORDER BY created DESC,id LIMIT 51 OFFSET ?',...memberParams,offset);
        const counts={pending:(await first(db,"SELECT COUNT(*) AS total FROM market_portfolios WHERE state='pending'"+filter,...params)).total,published:(await first(db,"SELECT COUNT(*) AS total FROM market_portfolios WHERE state='approved'"+filter,...params)).total,members:(await first(db,'SELECT COUNT(*) AS total FROM community_members'+memberFilter,...memberParams)).total};
        const stateCounts=await all(db,'SELECT state,COUNT(*) AS total FROM market_portfolios GROUP BY state'),states=Object.fromEntries(stateCounts.map(x=>[x.state,x.total]));
        const totals={members:(await first(db,'SELECT COUNT(*) AS total FROM community_members')).total,pending:states.pending||0,published:states.approved||0,activeBusinesses:(states.pending||0)+(states.approved||0),inactiveBusinesses:(states.withdrawn||0)+(states.rejected||0)};
        return json({pending:pending.slice(0,50).map(p=>({...p,payload:JSON.parse(p.payload)})),published:published.slice(0,50),counts,totals,next:pending.length>50||published.length>50||members.length>50,members:members.slice(0,50)});
      }
      if(path==='admin/moderate'&&method==='POST'){
        const p=await readJson(request);requireValue(/^[a-f0-9]{32}$/.test(p?.id||'')&&['approved','rejected'].includes(p.state),'Invalid moderation action.');
        const row=await first(db,"SELECT id FROM market_portfolios WHERE id=? AND state='pending'",p.id);requireValue(row,'Pending listing not found.',404);
        await initUploads(db);await purgeOldUploads(db);
        if(p.state==='approved'){const active=await first(db,'SELECT COUNT(*) AS total FROM market_uploads WHERE portfolio_id=?',p.id);requireValue(!active.total,'The seller is still adding media. Refresh after the upload completes.',409);}
        if(p.state==='rejected'){await db.batch([stmt(db,"UPDATE market_portfolios SET state='rejected',email='',payload='{}' WHERE id=? AND state='pending'",p.id),stmt(db,"DELETE FROM market_media_chunks WHERE media_id IN (SELECT m.id FROM market_media m JOIN market_portfolios p ON m.portfolio_id=p.id WHERE p.id=? AND p.state='rejected')",p.id),stmt(db,"DELETE FROM market_media WHERE portfolio_id=? AND EXISTS(SELECT 1 FROM market_portfolios WHERE id=? AND state='rejected')",p.id,p.id)]);}else{const approved=await run(db,"UPDATE market_portfolios SET state='approved' WHERE id=? AND state='pending' AND NOT EXISTS(SELECT 1 FROM market_uploads WHERE portfolio_id=?)",p.id,p.id);requireValue(approved.meta.changes===1,"The listing is being updated. Refresh and try again.",409);}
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
      if(category){requireValue(CATEGORIES.includes(category),'Invalid category.');conditions.push("(json_extract(payload,'$.category')=? OR EXISTS(SELECT 1 FROM json_each(payload,'$.products') WHERE json_extract(value,'$.category')=?) OR (?='Other' AND coalesce(json_extract(payload,'$.category'),'')='' AND coalesce(json_array_length(payload,'$.products'),0)=0))");params.push(category,category,category);}
      if(search){conditions.push("instr(lower(payload),?)>0");params.push(search);}
      const total=(await first(db,'SELECT COUNT(*) AS total FROM market_portfolios WHERE '+conditions.join(' AND '),...params)).total;
      params.push(offset);
      const rows=await all(db,"SELECT id,created,payload FROM market_portfolios WHERE "+conditions.join(' AND ')+" ORDER BY created DESC LIMIT 26 OFFSET ?",...params);
      return json({portfolios:rows.slice(0,25).map(r=>({id:r.id,created:r.created,...JSON.parse(r.payload)})),next:rows.length>25?offset+25:null,total});
    }
    if(path.startsWith('market/')&&method==='GET'){
      const id=path.slice(7);requireValue(isId(id),'Business not found.',404);
      const row=await first(db,"SELECT id,created,payload FROM market_portfolios WHERE id=? AND state='approved'",id);
      requireValue(row,'Business not found or not yet published.',404);
      return json({portfolio:{id:row.id,created:row.created,...JSON.parse(row.payload)}});
    }
    if(path==='publish'&&method==='POST'){await rate(db,request,env,'receipt',20);return await publishOwn(request,db);}
    if(path==='upload/begin'&&method==='POST')return await beginMedia(request,db,env);
    if(path.startsWith('upload/chunk/')&&method==='POST'){const [, ,id,pos]=path.split('/');return await addChunk(request,db,id,Number(pos));}
    if(path.startsWith('upload/finish/')&&method==='POST')return await finishMedia(request,db,path.split('/')[2]);
    if(path.startsWith('upload/cancel/')&&method==='POST')return await cancelMedia(request,db,path.split('/')[2]);
    if(path.startsWith('media/')&&method==='GET')return await getMedia(request,db,env,path.slice(6));
    if(path==='members'&&method==='POST'){requireValue(env.COMMUNITY_MEMBERSHIP_OPEN==='true','Membership registration is currently closed. Existing member records are preserved.',410);await rate(db,request,env,'member',5);return await submitMember(request,db);}
    if(path==='market'&&method==='POST'){await rate(db,request,env,'market-attempt',50);return await submitMarket(request,db,env);}
    if((path==='receipt'||path==='withdraw')&&method==='POST'){await rate(db,request,env,'receipt',20);return await receipt(request,db,path==='withdraw');}
    return json({error:'Not found.'},404);
  }catch(err){if(err instanceof Fault)return json({error:err.message},err.status);console.error('community request failed',path,err?.name);return json({error:'The community service could not complete that request. Please try again later.'},503);}
}
