/* UmmahLight's original, progressively enhanced study tools. No account or microphone required. */
const $ = id => document.getElementById(id);
const make = (tag, text, cls) => { const el=document.createElement(tag); if(text!==undefined)el.textContent=text; if(cls)el.className=cls; return el; };
const btn=(label, onClick, cls='ulx-btn')=>{const b=make('button',label,cls);b.type='button';b.addEventListener('click',onClick);return b;};
const storage={
 get(key, fallback){try {const v=JSON.parse(localStorage.getItem('ulx-2027-'+key));return v??fallback}catch{return fallback}},
 set(key, value){try {localStorage.setItem('ulx-2027-'+key,JSON.stringify(value));return true}catch{return false}}
};
const array=value=>Array.isArray(value)?value:[];
const obj=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const dateKey=()=>new Date().toLocaleDateString('en-CA');
const norm=value=>value.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu,'').replace(/[’‘Ḥ]/g,'').replace(/\s+/g,' ').trim();
const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
const scrollToEl=el=>el?.scrollIntoView({block:'start',behavior:motion()});
const panel=(id,title,description)=>{
 const s=make('section',undefined,'ulx-panel');s.id=id;s.setAttribute('aria-labelledby',id+'-title');
 const h=make('h2',title);h.id=id+'-title';s.append(h);if(description)s.append(make('p',description,'ulx-muted'));return s;
};
function navigate(page,target,then){
 const nav=document.querySelector('.nav [data-page="'+page+'"]');
 if(nav)nav.click();else if(location.hash!=='#'+page)location.hash=page;
 setTimeout(()=>{then?.(); if(target)scrollToEl($(target))},100);
}
const entries=[
 ['quran','Qur’an reader','quran','qReaderPanel','Arabic translation recitation audio offline tajweed'],
 ['academy','Qur’an Academy','quran','quranAcademy','learn qaida lessons videos pronunciation alphabet'],
 ['hifz','Hifz practice','quran','ulxHifz','memorisation memorization repeat verses recall'],
 ['hadith','Hadith Library','hadith','hadithBooks','bukhari muslim prophetic narrations books'],
 ['maqamat','Maqāmāt al-Ḥarīrī','hadith','ulxMaqamat','maqamatul hariri مقامات الحريري english translation literature'],
 ['prayer','Prayer times','prayer',null,'salah hijri qibla adhan'],
 ['adhan','Automatic Adhan','prayer','adhanPanel','azan call prayer notification'],
 ['dua','Du’a & Dhikr','dua',null,'supplication tasbih ruqyah healing'],
 ['history','Seerah & Islamic history','history',null,'prophets sahabah stories'],
 ['learn','Learning Academy','learn',null,'courses kids education study'],
 ['exams','Exam practice','learn','examAcademy','WAEC NECO JAMB IELTS'],
 ['dictionary','Dictionaries','learn','learningDictionaries','Arabic English Yoruba vocabulary'],
 ['qa','Islamic Q&A','qa',null,'quiz questions answers'],
 ['ramadan','Ramadan Centre','ramadan',null,'fasting iftar suhur 100 questions'],
 ['ramplan','Ramadan planner','ramadan','ulxRamadan','daily goals 30 day reading journal'],
 ['nasheeds','Nasheeds','nasheeds',null,'songs listening'],
 ['market','Market directory','market',null,'business shops products skills categories'],
 ['membership','Prayer & Service Centre','membership',null,'community daily prayer service planner foundation'],
 ['wpf','Worldwide Prayer Family','wpf',null,'donate charity live videos foundation'],
 ['journal','My study notebook','learn','ulxJournal','notes reflections writing private local']
];
const byEntry=id=>entries.find(e=>e[0]===id);
let pins=array(storage.get('pins',[])).filter(id=>byEntry(id)).slice(0,8);
let recent=array(storage.get('recent',[])).filter(id=>byEntry(id)).slice(0,6);
function openEntry(e){
 if(!e)return;
 recent=[e[0],...recent.filter(id=>id!==e[0])].slice(0,6);storage.set('recent',recent);renderShortcuts?.();
 navigate(e[2],e[3],()=>{
  if(e[0]==='academy'||e[0]==='hifz')$('qOpenAcademy')?.click();
  if(e[0]==='quran')$('qOpenReader')?.click();
  if(e[0]==='hifz')openHifz?.();
  if(e[0]==='maqamat')openBook?.(0);
 });
}
let renderShortcuts,openHifz,openBook;
function home(){
 const grid=$('featureGrid');if(!grid)return;
 const wrap=make('div',undefined,'ulx-home'), heading=make('div',undefined,'ulx-home-head');
 const text=make('div');text.append(make('h2','Find what you need'),make('p','Search worship, learning, Ramadan and community tools.'));
 const field=make('input');field.type='search';field.placeholder='Try “Hifz”, “Ramadan” or “Maqamat”';field.setAttribute('aria-label','Search UmmahLight features');
 heading.append(text,field);
 const results=make('div',undefined,'ulx-results');results.hidden=true;results.setAttribute('aria-live','polite');
 const shortcuts=make('div',undefined,'ulx-shortcuts');const caption=make('p',undefined,'ulx-home-caption');
 function toggle(id){pins=pins.includes(id)?pins.filter(x=>x!==id):[id,...pins].slice(0,8);storage.set('pins',pins);renderShortcuts();search();}
 function row(e){const r=make('div',undefined,'ulx-result');r.append(btn(e[1],()=>openEntry(e),'ulx-result-open'));const star=btn(pins.includes(e[0])?'★':'☆',()=>toggle(e[0]),'ulx-star');star.setAttribute('aria-label',(pins.includes(e[0])?'Unpin ':'Pin ')+e[1]);star.setAttribute('aria-pressed',String(pins.includes(e[0])));r.append(star);return r;}
 function search(){
  const q=norm(field.value.trim());results.hidden=!q;results.replaceChildren();if(!q)return;
  const tokens=q.split(/\s+/);const matches=entries.filter(e=>tokens.every(t=>norm(e[1]+' '+e[4]).includes(t)));
  if(!matches.length)results.append(make('p','No matching feature. Try Qur’an, prayer or Ramadan.'));
  else matches.forEach(e=>results.append(row(e)));
 }
 renderShortcuts=()=>{
  shortcuts.replaceChildren();const ids=pins.length?pins:[...new Set([...recent,'quran','hifz','ramplan','maqamat'])].slice(0,4);
  caption.textContent=pins.length?'Your saved shortcuts':recent.length?'Recently opened & quick access':'Quick access';
  ids.forEach(id=>{const e=byEntry(id);if(e)shortcuts.append(row(e));});
 };
 field.addEventListener('input',search);field.addEventListener('keydown',e=>{if(e.key==='Enter'){const first=results.querySelector('.ulx-result-open');if(first)first.click();}});
 wrap.append(heading,results,caption,shortcuts);grid.before(wrap);
 renderShortcuts();
}
function book(){
 const catalog=$('hadithBooks');if(!catalog)return;
 const section=panel('ulxMaqamat','Maqāmāt al-Ḥarīrī · مقامات الحريري','Classical Arabic literature · English translation · Not a Hadith collection.');
 const intro=make('p','The Assemblies of al Harîri, a renowned work of Arabic eloquence. Read all fifty assemblies in the historic two-volume English translation, with literary and grammatical notes.');
 const sections=make('div',undefined,'ulx-actions');
 const reader=make('div',undefined,'ulx-reader');reader.hidden=true;
 const details=make('p',undefined,'ulx-muted');const frameWrap=make('div',undefined,'ulx-book-frame');const status=make('p',undefined,'ulx-muted');status.setAttribute('role','status');
 const fallback=make('p','The historic translation is public domain. The searchable text is machine-transcribed and may contain OCR errors, especially in Arabic or footnotes. The scan remains the reference edition.');fallback.className='ulx-muted';
 const switcher=btn('Use scanned edition',()=>load(current,mode==='text'?'scan':mode==='scan'?'pdf':'text'));const close=btn('Close reader',()=>{request++;reader.hidden=true;frameWrap.replaceChildren();scrollToEl(section)});
 reader.append(details,switcher,close,status,frameWrap,fallback);
 const volumes=[
 {title:'Volume I · Assemblies 1–26',credit:'Thomas Chenery, 1867 · Williams and Norgate',id:'assembliesalhar00alhgoog'},
 {title:'Volume II · Assemblies 27–50',credit:'F. Steingass, 1898 · Royal Asiatic Society',id:'assembliesalhar01alhgoog'}
 ];
 let current=0,mode='text',request=0;const cached=new Map();
 function textView(text,volume){const blocks=[];const paragraphs=text.replace(/\r/g,'').split(/\n\s*\n/);let chunk='';for(const para of paragraphs){if(chunk.length+para.length>8500&&chunk){blocks.push(chunk);chunk=''}if(para.length>10000){for(let i=0;i<para.length;i+=8500)blocks.push(para.slice(i,i+8500))}else chunk+=(chunk?'\n\n':'')+para}if(chunk)blocks.push(chunk);
  const top=make('div',undefined,'ulx-book-top'),search=make('input');search.type='search';search.placeholder='Search this volume';search.setAttribute('aria-label','Search translation text');
  const pageSelect=make('select');pageSelect.setAttribute('aria-label','Choose reading section');blocks.forEach((_,i)=>{const o=make('option','Reading section '+(i+1)+' of '+blocks.length);o.value=String(i);pageSelect.append(o)});
  const content=make('div',undefined,'ulx-book-text');const label=make('p',undefined,'ulx-muted');let index=Math.min(blocks.length-1,Math.max(0,Number(obj(storage.get('book-position',{}))[volume])||0));
  function show(i){index=Math.max(0,Math.min(blocks.length-1,i));content.textContent=blocks[index];pageSelect.value=String(index);label.textContent='Reading section '+(index+1)+' of '+blocks.length+' · digitised historical text';prev.disabled=index===0;next.disabled=index===blocks.length-1;const saved=obj(storage.get('book-position',{}));saved[volume]=index;storage.set('book-position',saved)}
  const prev=btn('← Previous section',()=>show(index-1)),next=btn('Next section →',()=>show(index+1)),find=btn('Find next',()=>{const q=norm(search.value.trim());if(!q)return;for(let i=1;i<=blocks.length;i++){const k=(index+i)%blocks.length;if(norm(blocks[k]).includes(q)){show(k);return}}label.textContent='No matching passage in this volume.'});
  pageSelect.addEventListener('change',()=>show(Number(pageSelect.value)));search.addEventListener('keydown',e=>{if(e.key==='Enter')find.click()});top.append(search,find,pageSelect,prev,next);frameWrap.replaceChildren(top,label,content);show(index);
 }
 async function load(i,kind='text'){const turn=++request;current=i;mode=kind;const v=volumes[i];reader.hidden=false;details.textContent=v.title+' — '+v.credit+' · Public-domain University of Michigan scan, digitised for Internet Archive.';
  switcher.textContent=kind==='text'?'Use scanned edition':kind==='scan'?'Use PDF view':'Use searchable text';frameWrap.replaceChildren();buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));scrollToEl(reader);
  if(kind==='text'){status.textContent='Loading the complete translated volume…';try{let text=cached.get(i);if(!text){const r=await fetch('/api/maqamat?volume='+(i+1));if(!r.ok)throw Error();text=await r.text();if(text.length<50000)throw Error();cached.set(i,text)}if(turn!==request||reader.hidden)return;textView(text,i+1);status.textContent='Full historic translation loaded. Search, select a reading section or continue from your saved place.'}catch{if(turn===request)status.textContent='The archive text is temporarily unavailable. Try the scanned edition or retry.'}return}
  status.textContent='Loading the digitised historical edition…';const f=make('iframe');f.title=v.title+' — Maqāmāt al-Ḥarīrī';f.referrerPolicy='strict-origin-when-cross-origin';
  f.src=kind==='pdf'?'https://archive.org/download/'+v.id+'/'+v.id+'.pdf':'https://archive.org/embed/'+v.id;
  f.loading='eager';f.addEventListener('load',()=>{if(turn===request)status.textContent='Use the reader’s controls to turn pages. If content does not appear, return to the searchable text.'});frameWrap.replaceChildren(f);
 }
 const buttons=volumes.map((v,i)=>btn(v.title,()=>load(i)));sections.append(...buttons);
 openBook=i=>{if($('hadithReader')&&!$('hadithReader').hidden)$('hadithBack')?.click();$('hadithSearch').value='';$('hadithSearch').dispatchEvent(new Event('input'));load(i);};
 section.append(intro,sections,reader);
 catalog.after(section);
 const input=$('hadithSearch'),nativeReader=$('hadithReader');
 const refresh=()=>{const term=norm(input.value.trim());const match=!term||term.split(/\s+/).every(t=>norm('maqamat maqamatul al hariri hariri المقامات مقامات الحريري classical english translation literature assemblies').includes(t));section.hidden=!nativeReader.hidden||!match;if(term&&match){const empty=catalog.querySelector(':scope > p');if(empty&&empty.textContent.startsWith('No matching book'))empty.hidden=true;}if(section.hidden&&!reader.hidden){request++;reader.hidden=true;frameWrap.replaceChildren();}};
 input.addEventListener('input',refresh);
 new MutationObserver(refresh).observe(nativeReader,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(()=>{if(!$('hadith').classList.contains('active')&&!reader.hidden){request++;reader.hidden=true;frameWrap.replaceChildren()}}).observe($('hadith'),{attributes:true,attributeFilter:['class']});
}
function ramadan(){
 const anchor=$('ramadanToday');if(!anchor)return;
 const s=panel('ulxRamadan','My Ramadan journey','Choose a day, set a reading goal and record your progress. Use the day number that matches your local moon-sighting announcement, whether Ramadan has 29 or 30 days.');
 s.classList.add('ulx-ramadan');let data=obj(storage.get('ramadan',{}));let day=1;
 const stats=make('p',undefined,'ulx-summary'),dayGrid=make('div',undefined,'ulx-days'), form=make('div',undefined,'ulx-form');
 const goal=make('input');goal.type='number';goal.min='0';goal.max='1440';goal.step='1';goal.setAttribute('aria-label','Planned Qur’an reading minutes');
 const actual=make('input');actual.type='number';actual.min='0';actual.max='1440';actual.step='1';actual.setAttribute('aria-label','Completed Qur’an reading minutes');
 const duaa=make('input');duaa.type='checkbox';const charity=make('input');charity.type='checkbox';
 const note=make('textarea');note.rows=3;note.maxLength=1000;note.placeholder='A reflection, gratitude or intention';
 const status=make('p',undefined,'ulx-muted');status.setAttribute('role','status');
 const wrapLabel=(name,control)=>{const l=make('label');l.append(make('span',name),control);return l};
 const checks=make('div',undefined,'ulx-actions');checks.append(wrapLabel('Du’a / dhikr',duaa),wrapLabel('Act of kindness',charity));
 const formTitle=make('h3');
 const validMinutes=v=>Math.min(1440,Math.max(0,Math.trunc(Number(v)||0)));
 function save(){
  const item={goal:validMinutes(goal.value),actual:validMinutes(actual.value),duaa:duaa.checked,charity:charity.checked,note:note.value.trim()};
  data[day]=item;status.textContent=storage.set('ramadan',data)?'Saved on this device.':'Storage unavailable; kept for this visit only.';paintDays();
 }
 const link=btn('Open Qur’an reader',()=>openEntry(byEntry('quran')));
 form.append(formTitle,wrapLabel('Reading goal (minutes)',goal),wrapLabel('Minutes read',actual),checks,wrapLabel('Reflection',note),btn('Save day',save,'ulx-btn ulx-primary'),link,status);
 function paintDays(){dayGrid.replaceChildren();for(let i=1;i<=30;i++){const e=obj(data[i]);const b=btn(String(i),()=>selectDay(i),'ulx-day');b.setAttribute('aria-label','Ramadan day '+i+(e.actual||e.duaa||e.charity?' · progress recorded':''));b.setAttribute('aria-pressed',String(i===day));if(e.actual||e.duaa||e.charity)b.classList.add('ulx-done');dayGrid.append(b)}
  const records=Object.values(data).map(obj);let logged=records.filter(e=>e.actual||e.duaa||e.charity||e.note).length;const min=records.reduce((sum,e)=>sum+validMinutes(e.actual),0);stats.textContent=logged+(logged===1?' day':' days')+' recorded · '+min+(min===1?' minute':' minutes')+' of Qur’an reading';
 }
 function selectDay(i){day=i;const e=obj(data[i]);formTitle.textContent='Day '+day;goal.value=validMinutes(e.goal??15);actual.value=validMinutes(e.actual);duaa.checked=!!e.duaa;charity.checked=!!e.charity;note.value=typeof e.note==='string'?e.note:'';status.textContent='';paintDays();}
 s.append(stats,dayGrid,form,make('p','This is a personal planner, not a ruling about fasting or a public record of worship.','ulx-muted'));anchor.after(s);selectDay(1);
}
function journal(){
 const section=$('learn')?.querySelector('.wrap.content');if(!section)return;
 const s=panel('ulxJournal','My study notebook','Keep your Qur’an reflections, Hadith study notes and lesson questions privately on this device.');
 let notes=array(storage.get('notes',[])).filter(n=>n&&typeof n.title==='string'&&typeof n.body==='string').slice(0,100);
 let editing=null;
 const title=make('input');title.placeholder='Note title';title.maxLength=100;title.setAttribute('aria-label','Note title');
 const body=make('textarea');body.placeholder='Write what you learned or a question to ask your teacher…';body.maxLength=5000;body.rows=5;body.setAttribute('aria-label','Note text');
 const status=make('p',undefined,'ulx-muted');status.setAttribute('role','status');const list=make('div',undefined,'ulx-note-list');
 function reset(){editing=null;title.value='';body.value=''}
 function save(){const t=title.value.trim(),b=body.value.trim();if(!t||!b){status.textContent='Please enter a title and note.';return}const n={id:editing||String(Date.now())+'-'+Math.random().toString(36).slice(2,7),title:t,body:b,date:dateKey()};notes=[n,...notes.filter(x=>x.id!==n.id)].slice(0,100);status.textContent=storage.set('notes',notes)?'Note saved on this device.':'Storage unavailable; kept for this visit only.';reset();render()}
 function render(){list.replaceChildren();if(!notes.length){list.append(make('p','No notes yet.','ulx-muted'));return}
  for(const n of notes){const a=make('article',undefined,'ulx-note');const p=make('p',n.body);p.className='ulx-note-text';a.append(make('h3',n.title),make('small',String(n.date||'')),p,btn('Edit',()=>{editing=n.id;title.value=n.title;body.value=n.body;title.focus()}),btn('Remove',()=>{if(!confirm('Remove this note?'))return;notes=notes.filter(x=>x.id!==n.id);if(editing===n.id)reset();storage.set('notes',notes);render()}));list.append(a)}
 }
 function download(){if(!notes.length){status.textContent='Save a note before exporting.';return}
  const url=URL.createObjectURL(new Blob([notes.map(n=>n.title+'\n'+n.date+'\n'+n.body).join('\n\n---\n\n')],{type:'text/plain;charset=utf-8'}));const a=make('a');a.href=url;a.download='ummahlight-study-notes.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const actions=make('div',undefined,'ulx-actions');actions.append(btn('Save note',save,'ulx-btn ulx-primary'),btn('New note',()=>{reset();status.textContent='';title.focus()}),btn('Export notes',download));
 s.append(title,body,actions,status,list);section.append(s);render();
}
function hifz(){
 const academy=$('quranAcademy');if(!academy)return;
 const s=panel('ulxHifz','Hifz & revision studio','Practise recalling an ayah, reveal its text and hear the authentic recitation. Choose a surah and rehearse at your pace.');
 const details=make('details',undefined,'ulx-hifz-details');details.append(make('summary','Open interactive practice'));
 const controls=make('div',undefined,'ulx-form');
 const select=make('select');select.setAttribute('aria-label','Hifz surah');
 const names=["","Al-Fatihah","Al-Baqarah","Ali 'Imran","An-Nisa","Al-Ma'idah","Al-An'am","Al-A'raf","Al-Anfal","At-Tawbah","Yunus","Hud","Yusuf","Ar-Ra'd","Ibrahim","Al-Hijr","An-Nahl","Al-Isra","Al-Kahf","Maryam","Taha","Al-Anbya","Al-Hajj","Al-Mu'minun","An-Nur","Al-Furqan","Ash-Shu'ara","An-Naml","Al-Qasas","Al-'Ankabut","Ar-Rum","Luqman","As-Sajdah","Al-Ahzab","Saba","Fatir","Ya-Sin","As-Saffat","Sad","Az-Zumar","Ghafir","Fussilat","Ash-Shuraa","Az-Zukhruf","Ad-Dukhan","Al-Jathiyah","Al-Ahqaf","Muhammad","Al-Fath","Al-Hujurat","Qaf","Adh-Dhariyat","At-Tur","An-Najm","Al-Qamar","Ar-Rahman","Al-Waqi'ah","Al-Hadid","Al-Mujadila","Al-Hashr","Al-Mumtahanah","As-Saf","Al-Jumu'ah","Al-Munafiqun","At-Taghabun","At-Talaq","At-Tahrim","Al-Mulk","Al-Qalam","Al-Haqqah","Al-Ma'arij","Nuh","Al-Jinn","Al-Muzzammil","Al-Muddaththir","Al-Qiyamah","Al-Insan","Al-Mursalat","An-Naba","An-Nazi'at","'Abasa","At-Takwir","Al-Infitar","Al-Mutaffifin","Al-Inshiqaq","Al-Buruj","At-Tariq","Al-A'la","Al-Ghashiyah","Al-Fajr","Al-Balad","Ash-Shams","Al-Layl","Ad-Duhaa","Ash-Sharh","At-Tin","Al-'Alaq","Al-Qadr","Al-Bayyinah","Az-Zalzalah","Al-'Adiyat","Al-Qari'ah","At-Takathur","Al-'Asr","Al-Humazah","Al-Fil","Quraysh","Al-Ma'un","Al-Kawthar","Al-Kafirun","An-Nasr","Al-Masad","Al-Ikhlas","Al-Falaq","An-Nas"];
 for(let i=1;i<=114;i++){const o=make('option',i+'. '+(names[i]||'Surah '+i));o.value=String(i);select.append(o)}
 const saved=obj(storage.get('hifz',{}));select.value=String(Math.min(114,Math.max(1,Number(saved.surah)||112)));
 const repeats=make('select');repeats.setAttribute('aria-label','Ayah audio repeats');
 for(const i of [1,3,5]){const o=make('option',i+' time'+(i===1?'':'s'));o.value=String(i);repeats.append(o)}
 const status=make('p','Select a surah and start your practice.','ulx-muted');status.setAttribute('role','status');
 const verse=make('div','', 'ulx-ayah');verse.setAttribute('lang','ar');verse.dir='rtl';verse.hidden=true;
 const progress=make('p',undefined,'ulx-summary');
 const audio=make('audio');audio.preload='none';audio.hidden=true;
 let verses=[],idx=0,request=0,loop=0,display='hidden',active=false,marked=obj(saved.marked);let controller,claiming=false;
 const key=()=>select.value+':'+(idx+1);
 const selectedName=()=>select.options[select.selectedIndex]?.textContent||'Surah';
 function store(){saved.surah=Number(select.value);saved.index=idx;saved.marked=marked;storage.set('hifz',saved)}
 function stop(){loop=0;active=false;audio.pause();audio.removeAttribute('src');audio.load();play.textContent='▶ Listen';}
 function paint(){const a=verses[idx];verse.hidden=!a;const n=verses.length;progress.textContent=a?'Ayah '+(idx+1)+' of '+n+' · '+Object.keys(marked).filter(k=>k.startsWith(select.value+':')&&marked[k]).length+' marked for this surah':'';
  if(a)verse.textContent=display==='shown'?a.text:display==='hint'?a.text.trim().split(/\s+/)[0]+' …':'•••••';
  hint.disabled=reveal.disabled=play.disabled=mark.disabled=!a;prev.disabled=!a||idx===0;next.disabled=!a||idx===n-1;hide.disabled=!a;
  mark.textContent=marked[key()]?'✓ Marked reviewed':'Mark reviewed';
 }
 function change(i){stop();idx=i;display='hidden';store();paint();}
 function validAudio(v){try{const u=new URL(v);return u.protocol==='https:'&&['cdn.islamic.network','cdn.alquran.cloud'].includes(u.hostname)}catch{return false}}
 async function load(){
  stop();controller?.abort();controller=new AbortController();const own=controller,id=++request,number=Number(select.value);verses=[];idx=0;paint();status.textContent='Loading '+selectedName()+'…';const timer=setTimeout(()=>own.abort(),18000);
  try{const r=await fetch('https://api.alquran.cloud/v1/surah/'+number+'/ar.alafasy',{signal:own.signal});if(!r.ok)throw Error();const json=await r.json();const d=json.data;
   if(id!==request)return;if(d?.number!==number||!Array.isArray(d.ayahs)||!d.ayahs.length||!d.ayahs.every(a=>typeof a.text==='string'&&validAudio(a.audio)))throw Error();
   verses=d.ayahs;idx=number===Number(saved.surah)?Math.min(verses.length-1,Math.max(0,Math.trunc(Number(saved.index)||0))):0;display='hidden';status.textContent=d.englishName+' · Read from memory, then reveal to check. Audio: Mishary Rashid Alafasy.';store();paint();
  }catch{if(id===request)status.textContent='Could not load this lesson. Check your internet connection and retry.'}finally{clearTimeout(timer)}
 }
 function listen(){
  if(active){stop();return}const a=verses[idx];if(!a)return;
  const adhan=$('adhanAudio');if(adhan&&!adhan.paused){status.textContent='Please wait for the Adhan to finish.';return;}
  // The existing player already responds to academy-start. Stop the video and tutor too.
  if($('qcPlayer')&&!$('qcPlayer').hidden)$('qcClose')?.click();
  claiming=true;window.dispatchEvent(new Event('ummah:academy-start'));window.dispatchEvent(new Event('ummah:campus-open'));claiming=false;
  loop=Number(repeats.value)||1;active=true;audio.src=a.audio;play.textContent='■ Stop listening';
  const fail=()=>{stop();status.textContent='Audio could not play. Check your connection and try again.'};
  audio.play().catch(fail);
 }
 audio.addEventListener('ended',()=>{if(active&&--loop>0){audio.currentTime=0;audio.play().catch(()=>{stop();status.textContent='Audio interrupted. Tap Listen to retry.'})}else stop()});
 audio.addEventListener('error',()=>{if(active){stop();status.textContent='Audio unavailable. Please retry.'}});
 const hint=btn('First word hint',()=>{display='hint';paint()}), reveal=btn('Reveal ayah',()=>{display='shown';paint()},'ulx-btn ulx-primary'),hide=btn('Hide ayah',()=>{display='hidden';paint()}),play=btn('▶ Listen',listen),mark=btn('Mark reviewed',()=>{if(marked[key()])delete marked[key()];else marked[key()]=true;store();paint()}),prev=btn('← Previous ayah',()=>change(idx-1)),next=btn('Next ayah →',()=>change(idx+1));
 const row=make('div',undefined,'ulx-actions');row.append(select,btn('Load surah',load,'ulx-btn ulx-primary'));
 const actions=make('div',undefined,'ulx-actions');actions.append(hint,reveal,hide,repeats,play,mark,prev,next);
 controls.append(row,progress,verse,actions,status,audio,make('p','Source: AlQuran Cloud, ar.alafasy. This is self-directed review; it does not listen to your voice or assess Tajweed. Study with a qualified teacher for correction.','ulx-muted'));
 details.append(controls);s.append(details);
 $('qCampus')?.before(s);
 select.addEventListener('change',()=>{stop();controller?.abort();request++;verses=[];idx=0;paint();status.textContent='Tap Load surah to begin.';});
 details.addEventListener('toggle',()=>{if(!details.open)stop()});
 for(const evt of ['ummah:adhan-start','ummah:nasheed-start'])window.addEventListener(evt,stop);
 window.addEventListener('ummah:academy-start',()=>{if(!claiming)stop()});
 window.addEventListener('ummah:campus-open',()=>{if(!claiming)stop()});
 document.addEventListener('play',e=>{if(e.target!==audio&&e.target instanceof HTMLMediaElement)stop()},true);
 $('qAudio')?.addEventListener('play',stop);
 const stopIfInactive=()=>{if(!$('quran').classList.contains('active')||academy.hidden||!details.open)stop()};
 new MutationObserver(stopIfInactive).observe($('quran'),{attributes:true,attributeFilter:['class']});
 new MutationObserver(stopIfInactive).observe(academy,{attributes:true,attributeFilter:['hidden']});
 $('qcWatchTab')?.addEventListener('click',stop);$('qcPracticeTab')?.addEventListener('click',stop);
 openHifz=()=>{details.open=true;scrollToEl(s)};
 paint();
}
// Separate initializers prevent an unavailable add-on from affecting the core reader.
for(const init of [home,book,ramadan,journal,hifz]){try{init()}catch(error){console.warn('Optional UmmahLight tool unavailable:',error)}}
