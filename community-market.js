(function(){
'use strict';
const $=id=>document.getElementById(id);if(!$('market')||!$('membership'))return;
const API='/api/community/';
const MAX_PRODUCTS=12,MAX_DIRECT_VIDEO=100*1024*1024;
const cats=['Food & groceries','Fashion & modest wear','Books & education','Health & beauty','Home & lifestyle','Agriculture & livestock','Technology & services','Skills & tutoring','Other'];
const codes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ');
const display=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['en'],{type:'region'}):null;
const region=code=>{try{return display?.of(code)||code;}catch{return code;}};
const countries=codes.map(code=>[code,region(code)]).sort((a,b)=>a[1].localeCompare(b[1]));
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const addOptions=(select,entries)=>entries.forEach(([value,label])=>{const o=node('option',label);o.value=value;select.append(o);});
document.querySelectorAll('#cmMarketForm select[name=country],#cmCountryFilter').forEach(s=>addOptions(s,countries));
addOptions($('cmCategoryFilter'),cats.map(x=>[x,x]));
addOptions($('cmBusinessCategory'),cats.map(x=>[x,x]));
for(const category of ['',...cats]){const button=node('button',category||'All businesses','cm-category-chip');button.type='button';button.dataset.category=category;button.setAttribute('aria-pressed',String(!category));button.addEventListener('click',()=>{$('cmCategoryFilter').value=category;$('cmSearch').value='';listMarket();});$('cmCategoryChips').append(button);}
const categoriesOf=p=>[...new Set([p.category,...(p.products||[]).map(x=>x.category)].filter(Boolean))];
const shopHref=id=>'#market-shop?id='+id;

const status=(id,message,error=false)=>{const e=$(id);e.textContent=message;e.classList.toggle('error',error);};
const setBusy=(form,busy)=>form.querySelectorAll('button').forEach(b=>b.disabled=busy);
const marketFeedback=(message,error=false)=>{status('cmSubmitStatus',message,error);status('cmMarketFormStatus','');if(error){$('cmSubmitStatus').focus({preventScroll:true});$('cmSubmitStatus').scrollIntoView({block:'center',behavior:'smooth'});}};
async function request(path,options={}){
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),120000);let response;
 try{response=await fetch(API+path,{cache:'no-store',credentials:'same-origin',signal:controller.signal,...options});}catch(err){throw new Error(err.name==='AbortError'?'The connection timed out. Your entries are still here; please try again.':'Connection failed. Check your internet and try again. Your entries are still here.');}finally{clearTimeout(timer);}
 let result;try{result=await response.json();}catch{throw new Error('The community service is not yet available. Please try again later.');}
 if(!response.ok){const err=new Error(result.error||'Community registration is not yet active. Please check back.');err.status=response.status;throw err;}
 return result;
}
function post(path,data,token){return request(path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{'Authorization':'Bearer '+token}:{})},body:JSON.stringify(data)});}
let ready=false,offset=null,searchTimer,version=0;
function openForUse(value){ready=value;['cmMarketFields','cmReceiptFields'].forEach(x=>$(x).disabled=!value);if(!value){status('cmMarketStatus','The marketplace database is being activated. No business listings are available yet.');status('cmMarketFormStatus','Business submissions are temporarily closed until the secure database is activated.');}else{status('cmMarketFormStatus','Ready to accept business portfolios.');}}
function productFields(){
 const container=$('cmProductFields');if(container.children.length>=MAX_PRODUCTS)return;
 const p=node('section',undefined,'cm-product-fields');p.innerHTML='<div class="cm-row"><h3>Product details</h3><button type="button" class="btn cm-remove">Remove</button></div><div class="cm-fields"><label class="cm-field full">Product or service name (optional)<input name="name" maxlength="100" placeholder="e.g. Children’s clothing"></label><label class="cm-field">Category<select name="category"><option value="Other">Other / not sure</option></select></label><label class="cm-field">Delivery or collection<select name="fulfillment"><option>Both</option><option>Pickup</option><option>Delivery</option><option>Ask seller</option></select></label><label class="cm-field">Price (optional)<input type="number" name="price" min="0" max="999999999" step="0.01" placeholder="Leave blank to ask seller"></label><label class="cm-field">Currency<select name="currency"><option value="">Choose currency</option></select></label><label class="cm-field full">Description (optional)<textarea name="description" maxlength="800" placeholder="Tell customers about this product or service"></textarea></label><label class="cm-field">Product photo 1 (optional)<input name="photo1" type="file" accept="image/*"></label><label class="cm-field">Product photo 2 (optional)<input name="photo2" type="file" accept="image/*"></label><label class="cm-field">Product video (optional)<input name="video" type="file" accept="video/*,.mp4,.mov,.webm"><small class="cm-help">Choose a video from your phone. Uploads run separately after registration.</small></label><label class="cm-field">YouTube video link (optional; works for larger videos)<input name="youtube" type="text" inputmode="url" maxlength="500" placeholder="https://www.youtube.com/watch?v=…"></label></div>';
 addOptions(p.querySelector('select[name=category]'),cats.filter(x=>x!=='Other').map(x=>[x,x]));const primaryCurrencies=['NGN','USD','GBP','EUR','CAD','SAR','AED','GHS','KES','ZAR','INR','PKR','MYR','IDR','AUD','CHF','JPY','EGP','XOF','XAF','QAR','KWD','MAD','TRY','SGD','SEK','NOK','DKK','NZD','BRL'];const curr=[...new Set([...primaryCurrencies,...(Intl.supportedValuesOf?Intl.supportedValuesOf('currency'):[])])];addOptions(p.querySelector('select[name=currency]'),curr.map(x=>[x,x]));
 p.querySelector('.cm-remove').addEventListener('click',()=>{if(container.children.length>1){p.remove();renumber();}});container.append(p);renumber();
}
function renumber(){[...$('cmProductFields').children].forEach((p,i)=>{p.querySelector('h3').textContent='Product '+(i+1);p.querySelector('.cm-remove').hidden=$('cmProductFields').children.length===1;});$('cmAddProduct').disabled=$('cmProductFields').children.length>=MAX_PRODUCTS;}
productFields();$('cmAddProduct').addEventListener('click',productFields);
document.querySelectorAll('[data-cm-jump]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.cmJump)?.scrollIntoView({block:'start',behavior:'smooth'})));
function safeContact(card,p){
 const row=node('div',undefined,'cm-contact-list');
 function link(label,href,external=false){const a=node('a',label,'cm-contact-link');a.href=href;if(external){a.target='_blank';a.rel='noopener noreferrer';}row.append(a);}
 if(p.publicEmail&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.publicEmail))link('Email: '+p.publicEmail,'mailto:'+encodeURIComponent(p.publicEmail).replace('%40','@'));
 if(p.phone&&/^\d{7,15}$/.test(p.phone))link('Call: +'+p.phone,'tel:+'+p.phone);
 if(p.whatsapp&&/^\d{7,15}$/.test(p.whatsapp)){link('WhatsApp: +'+p.whatsapp,'https://wa.me/'+p.whatsapp,true);if(!p.phone)link('Call: +'+p.whatsapp,'tel:+'+p.whatsapp);}
 if(row.children.length)card.append(row);
}
const mediaUrl=id=>API+'media/'+id;
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
function renderPortfolio(p){
 const business=node('article',undefined,'cm-business'),head=node('div',undefined,'cm-biz-head'),body=node('div',undefined,'cm-biz-body');
 head.append(node('h3',p.business),node('div',[p.country?region(p.country):'',p.city].filter(Boolean).join(' · '),'cm-location'));if(p.owner)head.append(node('p','Owner / representative: '+p.owner,'cm-shop-owner'));
 for(const category of categoriesOf(p))head.append(node('span',category,'cm-tag'));
 head.append(node('p','Seller-provided listing · verify the business independently before paying.','cm-help'));
 if(p.about)body.append(node('p',p.about));
 if(p.address)body.append(node('p','Business address: '+p.address,'cm-help'));
 body.append(node('h4','Business contact'));safeContact(body,p);
 if(!p.publicEmail&&!p.phone&&!p.whatsapp)body.append(node('p','No public contact details supplied.','cm-help'));
 body.append(node('h4','Products and services'));
 const list=node('div',undefined,'cm-products');
 for(const product of p.products||[]){
  const c=node('div',undefined,'cm-one-product'),photos=node('div',undefined,'cm-photos');
  for(const id of product.photos||[]){if(!validId(id))continue;const img=node('img');img.src=mediaUrl(id);img.alt=product.name;img.loading='lazy';photos.append(img);}
  if(photos.children.length)c.append(photos);
  c.append(node('span',product.category,'cm-tag'),node('h4',product.name),node('div',product.price?product.currency+' '+product.price:'Contact seller for price','cm-price'),node('p',product.description),node('p','Fulfilment: '+product.fulfillment,'cm-help'));
  if(validId(product.video)||/^[\w-]{11}$/.test(product.youtube||'')){
   const watch=node('button','▶ View product video','btn');watch.type='button';watch.addEventListener('click',()=>{const current=c.querySelector('.cm-media');if(current){current.remove();watch.textContent='▶ View product video';return;}if(validId(product.video)){const v=node('video',undefined,'cm-media');v.controls=true;v.playsInline=true;v.preload='metadata';v.src=mediaUrl(product.video);c.append(v);}else{const frame=node('iframe',undefined,'cm-media');frame.title=product.name+' video';frame.src='https://www.youtube-nocookie.com/embed/'+product.youtube+'?autoplay=0&playsinline=1';frame.allow='encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';c.append(frame);}watch.textContent='Close video';});c.append(watch);
  }
  list.append(c);
 }
 if(list.children.length)body.append(list);else body.append(node('p','Product catalogue coming soon.','cm-help'));const report=node('a','Report a listing','cm-help');report.href='mailto:Worldwideprayerfamily@gmail.com?subject='+encodeURIComponent('UmmahLight Market listing report: '+p.id);body.append(report);business.append(head,body);return business;
}
let profileVersion=0;
async function showShop(){
 const sequence=++profileVersion,id=new URLSearchParams(location.hash.split('?')[1]||'').get('id');
 $('cmShopContent').replaceChildren();status('cmShopStatus','Loading business details…');
 if(!validId(id)){status('cmShopStatus','Business not found.',true);return;}
 try{const {portfolio}=await request('market/'+id);if(sequence!==profileVersion||!location.hash.startsWith('#market-shop?'))return;status('cmShopStatus','');$('cmShopContent').replaceChildren(renderPortfolio(portfolio));}
 catch(err){if(sequence===profileVersion)status('cmShopStatus',err.message,true);}
}
function renderShopListing(p){
 const card=node('article',undefined,'cm-shop-listing');const products=p.products||[];
 const thumb=products.flatMap(x=>x.photos||[]).find(validId);
 if(thumb){const img=node('img',undefined,'cm-shop-thumb');img.src=mediaUrl(thumb);img.alt=p.business;img.loading='lazy';card.append(img);}
 else card.append(node('div',(p.business||'Shop').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase(),'cm-shop-placeholder'));
 const title=node('h3'),name=node('a',p.business,'cm-shop-name');name.href=shopHref(p.id);title.append(name);card.append(title,node('p',[p.country?region(p.country):'',p.city].filter(Boolean).join(' · '),'cm-shop-location'));for(const category of categoriesOf(p))card.append(node('span',category,'cm-tag'));
 if(p.owner)card.append(node('p',p.owner,'cm-shop-owner'));
 if(products.length)card.append(node('span',products.length+' product'+(products.length===1?'':'s')+' / services','cm-tag'));else card.append(node('span','Business profile','cm-tag'));
 if(p.about)card.append(node('p',p.about.length>120?p.about.slice(0,117)+'…':p.about));
 safeContact(card,p);const open=node('a','View '+p.business,'btn dark');open.href=shopHref(p.id);card.append(open);
 return card;
}

async function listMarket(append=false){
 if(!ready)return;const thisVersion=++version;const out=$('cmBusinesses');$('cmMore').hidden=true;
 if(!append){out.replaceChildren();offset=null;status('cmMarketStatus','Loading businesses…');}document.querySelectorAll('#cmCategoryChips button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===$('cmCategoryFilter').value)));
 const query=new URLSearchParams({offset:String(append?offset||0:0),q:$('cmSearch').value.trim().slice(0,100),country:$('cmCountryFilter').value,category:$('cmCategoryFilter').value});
 try{const result=await request('market?'+query);if(thisVersion!==version)return;
  if(!append)out.replaceChildren();
  for(const p of result.portfolios)out.append(renderShopListing(p));
  offset=result.next;$('cmMore').hidden=offset==null;
  if(!out.children.length){out.append(node('p','No published businesses match this selection. Try another category or clear your search.','cm-empty'));status('cmMarketStatus','');}
  else status('cmMarketStatus',out.children.length+' of '+(result.total??out.children.length)+' businesses displayed.');
 }catch(err){if(thisVersion===version)status('cmMarketStatus',err.message,true);}
}
$('cmMore').addEventListener('click',()=>listMarket(true));$('cmSearch').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>listMarket(),300);});['cmCountryFilter','cmCategoryFilter'].forEach(id=>$(id).addEventListener('change',()=>listMarket()));
async function compress(file){
 if(!file||!file.size)return null;if(file.type&&!file.type.startsWith('image/'))throw new Error('Choose a photo from your gallery.');
 if(file.size>25*1024*1024)throw new Error('Choose a photo under 25 MB to resize.');
 // Re-encode on device to reduce file size and remove original photo metadata.
 let image,objectUrl;
 try{if(typeof createImageBitmap==='function')image=await createImageBitmap(file);}catch{}
 if(!image){objectUrl=URL.createObjectURL(file);try{image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('This photo could not be opened. Choose a JPEG, PNG, WebP or a screenshot.'));img.src=objectUrl;});}catch(err){URL.revokeObjectURL(objectUrl);throw err;}}
 const scale=Math.min(1,1200/Math.max(image.width,image.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);if(typeof image.close==='function')image.close();if(objectUrl)URL.revokeObjectURL(objectUrl);
 for(const quality of [.82,.68,.5,.35]){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=500*1024)return new File([blob],'product-photo.jpg',{type:'image/jpeg'});}
 throw new Error('Photo is too detailed to resize below 500 KB. Please choose a smaller photograph.');
}
let submission=null,submitting=false;
const newSubmission=()=>({submissionId:Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''),submissionKey:Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')});
const marketForm=$('cmMarketForm');
let skipMedia=false;
const mediaStatus=(message,done,total)=>{status('cmUploadStatus',message);$('cmUploadProgress').hidden=!total;$('cmUploadProgress').max=total||1;$('cmUploadProgress').value=done||0;};
$('cmSkipMedia').addEventListener('click',()=>{skipMedia=true;$('cmSkipMedia').disabled=true;mediaStatus('Finishing the current upload part, then skipping remaining optional media.');});
function videoMime(file){const t=file.type.toLowerCase(),ext=file.name.split('.').pop().toLowerCase();if(['video/mp4','video/webm','video/quicktime'].includes(t))return t;return ({mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',webm:'video/webm'})[ext]||'';}
function normalizedYoutube(value){const s=value.trim();if(!s)return '';try{const u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s),host=u.hostname;const id=host==='youtu.be'?u.pathname.slice(1):['youtube.com','www.youtube.com','m.youtube.com'].includes(host)?(u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|embed)\/([\w-]{11})$/)?.[1]):'';if(!id||!/^[-\w]{11}$/.test(id))return '';return 'https://www.youtube.com/watch?v='+id;}catch{return '';}}
async function withRetry(task,retries=2){for(let i=0;;i++){try{return await task();}catch(err){if(i>=retries||skipMedia||!(err.status===undefined||err.status===429||err.status>=500))throw err;await new Promise(resolve=>setTimeout(resolve,600*(i+1)));}}}
async function sendMedia(entry,receipt,label){
 const file=entry.file,mediaId=newSubmission().submissionId,mime=entry.slot==='video'?videoMime(file):file.type;
 if(!mime)throw new Error('Unsupported file format. Choose MP4, MOV, WebM or a YouTube link.');
 if(entry.slot==='video'&&file.size>MAX_DIRECT_VIDEO)throw new Error('The direct video upload limit is 100 MB on the free hosting plan. Use a YouTube link for larger videos.');
 const headers={'X-Portfolio-Receipt':receipt};let complete=false;
 try{
  const begin=await withRetry(()=>request('upload/begin',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({id:mediaId,product:entry.product,slot:entry.slot,size:file.size,mime})}),1);
  if(begin.done)return;
  const chunk=begin.chunk;if(!Number.isInteger(chunk)||chunk<=0)throw new Error('Upload could not start.');
  const total=Math.ceil(file.size/chunk);
  for(let pos=0;pos<total;pos++){
   if(skipMedia)throw new Error('Skipped at your request.');
   const part=file.slice(pos*chunk,Math.min(file.size,(pos+1)*chunk));
   mediaStatus(label+' — '+Math.round(pos/total*100)+'% uploaded',pos,total);
   await withRetry(()=>request('upload/chunk/'+mediaId+'/'+pos,{method:'POST',headers:{...headers,'Content-Type':'application/octet-stream'},body:part}));
  }
  await withRetry(()=>request('upload/finish/'+mediaId,{method:'POST',headers}),1);complete=true;
  mediaStatus(label+' — uploaded successfully',total,total);
 }finally{if(!complete){try{await request('upload/cancel/'+mediaId,{method:'POST',headers});}catch{}}}
}

marketForm.addEventListener('invalid',event=>{const details=event.target.closest('details');if(details)details.open=true;const label=event.target.closest('label')?.textContent.trim()||'required field';status('cmSubmitStatus','Please complete or correct: '+label+'.',true);event.target.classList.add('cm-invalid');},true);
marketForm.addEventListener('input',event=>event.target.classList.remove('cm-invalid'));
function formValues(form,names){const data=new FormData(form);const obj={};for(const name of names)obj[name]=String(data.get(name)||'');obj.adult=data.get('adult')==='on';obj.consent=data.get('consent')==='on';return obj;}
$('cmMarketForm').addEventListener('submit',async event=>{
 event.preventDefault();if(!ready||submitting)return;const form=event.currentTarget;
 submitting=true;skipMedia=false;setBusy(form,true);$('cmSubmitPortfolio').textContent='Registering your business…';marketFeedback('Saving your business details first. Photos and videos are optional.');
 try{
 const p=formValues(form,['business','category','owner','email','country','city','address','publicEmail','phone','whatsapp','about','website']);if(new FormData(form).get('sameEmail')==='on'&&!p.publicEmail)p.publicEmail=p.email;
 p.adult=p.consent;p.publishNow=true;p.products=[];const uploads=[],warnings=[];
 const blocks=[...$('cmProductFields').children];
 for(let i=0;i<blocks.length;i++){
  const block=blocks[i],item={};for(const key of ['name','category','fulfillment','price','currency','description','youtube'])item[key]=block.querySelector('[name="'+key+'"]').value.trim();
  const video=block.querySelector('[name=video]').files[0],photos=[block.querySelector('[name=photo1]').files[0],block.querySelector('[name=photo2]').files[0]];
  if(!item.name&&!item.description&&!item.price&&!item.youtube&&!video&&!photos.some(Boolean)&&item.category==='Other')continue;
  const idx=p.products.length;item.name=item.name||'Product '+(idx+1);if(!item.price)item.currency='';
  if(item.price&&!item.currency){warnings.push(item.name+': price not shown because no currency was selected.');item.price='';}
  if(item.youtube){const link=normalizedYoutube(item.youtube);if(!link)warnings.push(item.name+': the video link was not recognised.');item.youtube=link;}
  p.products.push(item);
  photos.forEach((file,j)=>{if(file)uploads.push({file,product:idx,slot:'photo'+(j+1),label:item.name+' photo '+(j+1)});});
  if(video){if(item.youtube)warnings.push(item.name+': using the YouTube video link instead of the uploaded video.');else uploads.push({file:video,product:idx,slot:'video',label:item.name+' video'});}
 }
 submission??=newSubmission();Object.assign(p,submission);const multipart=new FormData();multipart.append('portfolio',JSON.stringify(p));
 const result=await request('market',{method:'POST',body:multipart});
 $('cmSuccessMessage').textContent=result.state==='pending'?'Your business has been saved for foundation review. No code or media is required to complete registration.':result.state==='approved'?'Your business is now visible to everyone in the directory.':'Your business is already registered. Current status: '+result.state+'.';
 $('cmViewOwnShop').hidden=result.state!=='approved';$('cmViewOwnShop').href=shopHref(result.id);$('cmCode').textContent=result.receipt;$('cmPortfolioReceipt').hidden=false;form.hidden=true;marketFeedback('');
 $('cmRegisterAnother').disabled=true;$('cmPortfolioReceipt').focus({preventScroll:true});$('cmPortfolioReceipt').scrollIntoView({block:'center',behavior:'smooth'});
 $('cmSkipMedia').hidden=!uploads.length||!['pending','approved'].includes(result.state);$('cmSkipMedia').disabled=false;$('cmUploadProgress').hidden=true;
 if(['pending','approved'].includes(result.state)){
  for(let i=0;i<uploads.length;i++){
   if(skipMedia){warnings.push('Remaining optional media skipped.');break;}
   const entry=uploads[i],label='File '+(i+1)+' of '+uploads.length+' · '+entry.label;
   try{mediaStatus('Preparing '+label);if(entry.slot!=='video')entry.file=await compress(entry.file);if(!entry.file)throw new Error('Empty file.');await sendMedia(entry,result.receipt,label);}
   catch(err){warnings.push(entry.label+': '+err.message);}
  }
 }
 $('cmSkipMedia').hidden=true;$('cmUploadProgress').hidden=true;
 if(warnings.length){mediaStatus('Registration successful. Optional media/details not added: '+warnings.join(' • ')+' Your business is still registered. Contact the foundation if you want to add them later.');}
 else mediaStatus(uploads.length&&['pending','approved'].includes(result.state)?'Registration and selected media saved successfully.':'Registration complete. You can close this page.');
 form.reset();$('cmProductFields').replaceChildren();productFields();submission=null;if(result.state==='approved')listMarket();
 }catch(err){marketFeedback(err.message,true);}
 finally{submitting=false;setBusy(form,false);$('cmRegisterAnother').disabled=false;$('cmSkipMedia').hidden=true;$('cmSubmitPortfolio').textContent='Submit business registration';renumber();}
});
$('cmCopyCode').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('cmCode').textContent);status('cmCopyStatus','Private management code copied.');}catch{status('cmCopyStatus','Select and copy the private management code shown above.');}});
$('cmRegisterAnother').addEventListener('click',()=>{$('cmPortfolioReceipt').hidden=true;$('cmCode').textContent='';$('cmCopyStatus').textContent='';$('cmUploadStatus').textContent='';$('cmUploadProgress').hidden=true;marketForm.hidden=false;marketForm.querySelectorAll('details').forEach(d=>d.open=false);$('marketRegister').scrollIntoView({block:'start',behavior:'smooth'});marketForm.querySelector('[name=business]').focus({preventScroll:true});});
$('cmReceiptForm').addEventListener('submit',async event=>{event.preventDefault();if(!ready)return;try{const result=await post('receipt',{receipt:new FormData(event.currentTarget).get('receipt')});status('cmReceiptStatus','Portfolio status: '+result.state+'.');}catch(err){status('cmReceiptStatus',err.message,true);}});
$('cmPublishOwn').addEventListener('click',async()=>{if(!ready||!$('cmReceiptForm').reportValidity()||!confirm('Publish your selected business details, products, public contacts and media immediately for everyone to see?'))return;try{const result=await post('publish',{receipt:new FormData($('cmReceiptForm')).get('receipt'),consent:true});status('cmReceiptStatus','Your business is now published. You can find it in the directory.');listMarket();}catch(err){status('cmReceiptStatus',err.message,true);}});
$('cmWithdraw').addEventListener('click',async()=>{if(!ready||!$('cmReceiptForm').reportValidity()||!confirm('Withdraw this business portfolio and remove its media from the market?'))return;try{const result=await post('withdraw',{receipt:new FormData($('cmReceiptForm')).get('receipt')});status('cmReceiptStatus','Portfolio status: '+result.state+'.');listMarket();}catch(err){status('cmReceiptStatus',err.message,true);}});
let adminToken='',objectUrls=[],adminPage=0,adminSearchTimer,adminVersion=0;
function clearAdmin(){adminVersion++;adminToken='';adminPage=0;$('cmAdminSearch').value='';$('cmAdminForm').reset();$('cmAdminContent').hidden=true;$('cmAdminStats').replaceChildren();$('cmAdminCounts').textContent='';$('cmPending').replaceChildren();$('cmPublished').replaceChildren();$('cmMembers').replaceChildren();objectUrls.forEach(u=>URL.revokeObjectURL(u));objectUrls=[];}
function adminCredential(){return String(new FormData($('cmAdminForm')).get('token')||'');}
function adminPre(parent,value){parent.append(node('pre',value));}
async function queue(){
 const version=++adminVersion,token=adminToken;const query=new URLSearchParams({offset:String(adminPage*50),q:$('cmAdminSearch').value.trim().slice(0,100)});const data=await request('admin/queue?'+query,{headers:{'Authorization':'Bearer '+token}});if(!token||adminToken!==token||version!==adminVersion)return;
 const totals=data.totals;const stats=$('cmAdminStats');stats.replaceChildren();for(const [label,number] of [['Registered members',totals.members],['All active business registrations',totals.activeBusinesses],['Published businesses',totals.published],['Awaiting approval',totals.pending],['Withdrawn / rejected',totals.inactiveBusinesses]]){const card=node('div',undefined,'cm-admin-stat');card.append(node('strong',String(number)),node('span',label));stats.append(card);}
 $('cmAdminCounts').textContent=(data.counts.members??data.members.length)+' matching member records · '+(data.counts.pending+data.counts.published)+' matching active business records · Page '+(adminPage+1);$('cmAdminPrev').hidden=adminPage===0;$('cmAdminNext').hidden=!data.next;
 $('cmAdminContent').hidden=false;$('cmPending').replaceChildren();$('cmPublished').replaceChildren();$('cmMembers').replaceChildren();objectUrls.forEach(u=>URL.revokeObjectURL(u));objectUrls=[];
 for(const p of data.pending){
  const card=node('article',undefined,'cm-admin-card');card.append(node('h3',p.payload.business));adminPre(card,(p.payload.owner?'Owner / representative: '+p.payload.owner+'\n':'')+region(p.payload.country)+' · '+p.payload.city+'\nSubmitted: '+p.created+'\nPublic address: '+(p.payload.address||'—')+'\nPrivate email: '+p.email+'\nPublic email: '+p.payload.publicEmail+'\nPublic WhatsApp: '+p.payload.whatsapp+'\n'+p.payload.about);
  for(const product of p.payload.products){adminPre(card,product.name+' · '+product.category+' · '+product.currency+' '+product.price+'\n'+product.description+'\n'+product.fulfillment);for(const id of [...product.photos,...(product.video?[product.video]:[])]){const preview=node('button','Review uploaded media','btn');preview.type='button';preview.addEventListener('click',async()=>{try{const media=await fetch(mediaUrl(id),{headers:{Authorization:'Bearer '+adminToken},cache:'no-store'});if(!media.ok)throw new Error('Media unavailable');const blob=await media.blob();const u=URL.createObjectURL(blob);objectUrls.push(u);const element=node(blob.type.startsWith('video/')?'video':'img',undefined,'cm-media');if(element.tagName==='VIDEO')element.controls=true;element.src=u;card.append(element);preview.disabled=true;}catch(err){status('cmAdminStatus',err.message,true);}});card.append(preview);}if(product.youtube){const a=node('a','Review YouTube video','btn');a.href='https://www.youtube.com/watch?v='+product.youtube;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}}
  const row=node('div',undefined,'cm-row');for(const state of ['approved','rejected']){const b=node('button',state==='approved'?'Approve and publish':'Reject and remove media',state==='approved'?'btn gold':'btn');b.type='button';b.addEventListener('click',async()=>{if(!confirm(state==='approved'?'Publish this seller’s selected business details and media publicly?':'Reject this portfolio and delete its uploaded media?'))return;try{await post('admin/moderate',{id:p.id,state},adminToken);status('cmAdminStatus','Portfolio '+state+'.');await queue();}catch(err){status('cmAdminStatus',err.message,true);}});row.append(b);}card.append(row);$('cmPending').append(card);
 }
 if(!data.pending.length)$('cmPending').append(node('p','No pending portfolios.'));
 for(const p of data.published||[]){const c=node('article',undefined,'cm-admin-card');c.append(node('h3',p.business),node('p',p.selfPublished?'Published by seller · not independently reviewed':'Approved by foundation','cm-help'),node('p',[p.owner,region(p.country||''),p.city].filter(Boolean).join(' · '),'cm-help'),node('p','Private email: '+(p.email||'—')+' · '+p.created,'cm-help'));const b=node('button','Unpublish and remove media','btn');b.type='button';b.addEventListener('click',async()=>{if(!confirm('Remove this portfolio and uploaded media from the public marketplace?'))return;try{await post('admin/unpublish',{id:p.id},adminToken);await queue();}catch(err){status('cmAdminStatus',err.message,true);}});c.append(b);$('cmPublished').append(c);}
 if(!data.published?.length)$('cmPublished').append(node('p','No published portfolios.'));

 for(const m of data.members){const c=node('article',undefined,'cm-admin-card');c.append(node('h3',m.name));adminPre(c,m.email+'\n'+region(m.country)+' · '+m.city+'\nJoined: '+m.joined_year+' · Language: '+m.language+'\nInterests: '+m.interests+'\nOriginal suggestion: '+m.suggestion+'\nReceived: '+m.created);const b=node('button','Delete registration','btn');b.type='button';b.addEventListener('click',async()=>{if(!confirm('Permanently delete this membership registration?'))return;try{await post('admin/members/delete',{id:m.id},adminToken);await queue();}catch(err){status('cmAdminStatus',err.message,true);}});c.append(b);$('cmMembers').append(c);}
 if(!data.members.length)$('cmMembers').append(node('p','No membership records on this page.'));
}
async function refreshAdmin(){if(!adminToken)return;try{await queue();status('cmAdminStatus','Membership and business records refreshed.');}catch(err){status('cmAdminStatus',err.message,true);}}
$('cmAdminRefresh').addEventListener('click',()=>{adminPage=0;refreshAdmin();});$('cmAdminSearch').addEventListener('input',()=>{clearTimeout(adminSearchTimer);adminSearchTimer=setTimeout(()=>{adminPage=0;refreshAdmin();},300);});$('cmAdminPrev').addEventListener('click',()=>{adminPage=Math.max(0,adminPage-1);refreshAdmin();});$('cmAdminNext').addEventListener('click',()=>{adminPage++;refreshAdmin();});
$('cmAdminForm').addEventListener('submit',async event=>{event.preventDefault();adminToken=adminCredential();adminPage=0;$('cmAdminForm').reset();try{await queue();status('cmAdminStatus','Private dashboard opened.');}catch(err){clearAdmin();status('cmAdminStatus',err.message,true);}});
$('cmSetup').addEventListener('click',async()=>{const token=adminCredential()||adminToken;if(token.length<32){status('cmAdminStatus','Enter the configured administrator token.',true);return;}try{await post('admin/setup',{},token);status('cmAdminStatus','Database schema ready. Open the dashboard using your administrator token.');$('cmAdminForm').reset();await checkReady();}catch(err){status('cmAdminStatus',err.message,true);}});
$('cmAdminLogout').addEventListener('click',()=>{clearAdmin();status('cmAdminStatus','Dashboard closed.');});
new MutationObserver(()=>{if(!$('community-admin').classList.contains('active'))clearAdmin();}).observe($('community-admin'),{attributes:true,attributeFilter:['class']});
async function checkReady(){try{const r=await request('health');openForUse(r.ready===true);if(ready)listMarket();}catch{openForUse(false);}}
const planItems=[...document.querySelectorAll('[data-cm-plan]')];
function dayKey(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
let activeDay='',plan={};
function renderPlan(){const today=dayKey();if(activeDay!==today){activeDay=today;plan={};try{const saved=JSON.parse(localStorage.getItem('ummah-community-plan')||'{}');if(saved.day===today&&saved.tasks&&typeof saved.tasks==='object')plan=saved.tasks;}catch{}}
 $('cmPlanDate').textContent=new Intl.DateTimeFormat(undefined,{dateStyle:'full'}).format(new Date());for(const box of planItems)box.checked=plan[box.dataset.cmPlan]===true;const completed=planItems.filter(b=>b.checked).length;$('cmPlanProgress').value=completed;$('cmPlanCount').textContent=completed+' of '+planItems.length+' completed';}
function savePlan(){try{localStorage.setItem('ummah-community-plan',JSON.stringify({day:activeDay,tasks:plan}));}catch{}renderPlan();}
for(const box of planItems)box.addEventListener('change',()=>{const checked=box.checked;if(activeDay!==dayKey())renderPlan();plan[box.dataset.cmPlan]=checked;savePlan();});
$('cmPlanReset').addEventListener('click',()=>{plan={};savePlan();});renderPlan();window.addEventListener('focus',renderPlan);
function communityRoute(){if(location.hash.startsWith('#market-shop?'))showShop();else{profileVersion++;$('cmShopContent').replaceChildren();if(location.hash==='#membership')renderPlan();if(['#market','#community-admin'].includes(location.hash))checkReady();}}
communityRoute();window.addEventListener('hashchange',communityRoute);
})();
