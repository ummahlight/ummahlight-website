/* UmmahLight local prayer alarm; calculations from AlAdhan, recordings from MAWAQIT. */
(function(root){
 'use strict';
 const PRAYERS=['Fajr','Dhuhr','Asr','Maghrib','Isha'];
 const VOICES=['adhan-maquah','adhan-madina','adhan-egypt','adhan-quds','adhan-algeria','adhan-afassy'];
 const CDN='https://cdn.mawaqit.net/audio/';
 const SETTINGS='ummah-adhan-settings-v1', SCHEDULE='ummah-adhan-schedule-v1', FIRED='ummah-adhan-fired-v1', AUDIOCACHE='ummah-adhan-recordings-v1';
 const dayMs=86400000,graceMs=120000;
 function partsAt(ms,tz){
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const p=Object.fromEntries(fmt.formatToParts(new Date(ms)).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
  return p
 }
 function dayAt(ms,tz){const p=partsAt(ms,tz);return p.year+'-'+p.month+'-'+p.day}
 function localEpoch(date,clock,tz){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date),t=/^(\d{2}):(\d{2})(?:\s|$)/.exec(clock);
  if(!m||!t||+t[1]>23||+t[2]>59)return NaN;
  const target=Date.UTC(+m[1],+m[2]-1,+m[3],+t[1],+t[2]);let utc=target;
  for(let i=0;i<4;i++){const p=partsAt(utc,tz),local=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);let delta=target-local;if(!delta)break;utc+=delta}
  const p=partsAt(utc,tz);return dayAt(utc,tz)===date&&p.hour===t[1]&&p.minute===t[2]?utc:NaN
 }
 function keyOf(l){return [l.city,l.country,l.method,l.school].map(s=>String(s||'').trim().toLowerCase()).join('|')}
 function voiceUrl(id,prayer){return CDN+id+(prayer==='Fajr'?'-fajr':'')+'.mp3'}
 function dayEvents(record){
  const dd=record?.date?.gregorian?.date,tz=record?.meta?.timezone;
  if(!/^\d{2}-\d{2}-\d{4}$/.test(dd||'')||!tz)return [];
  const date=dd.split('-').reverse().join('-');
  try{partsAt(Date.now(),tz)}catch{return []}
  return PRAYERS.flatMap(name=>{
   const value=String(record.timings?.[name]||'');
   let at=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(value)?Date.parse(value):localEpoch(date,value,tz);
   if(!Number.isFinite(at)||dayAt(at,tz)!==date)return [];
   return [{name,at,date}]
  })
 }
 function dueAlarm(events,now,enabledAt,selected,seen){
  return events.find(e=>selected.includes(e.name)&&e.at>=enabledAt&&e.at<=now&&now-e.at<graceMs&&!seen(e))||null
 }
 function calendarText(events,city,now){
  const esc=s=>String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  const dt=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  let out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//UmmahLight//Prayer Reminders//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
  for(const e of events){
   const stamp=dt(e.at),summary=e.name+' prayer';
   out.push('BEGIN:VEVENT','UID:ummah-'+e.name+'-'+stamp+'@ummahlight.com','DTSTAMP:'+dt(now),'DTSTART:'+stamp,'DTEND:'+dt(e.at+5*60000),'SUMMARY:'+esc(summary),'DESCRIPTION:'+esc('Calculated Salah time for '+city+'. Confirm local mosque times. UmmahLight.com/#prayer'),'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M','DESCRIPTION:'+esc(summary),'END:VALARM','END:VEVENT')
  }
  out.push('END:VCALENDAR');return out.join('\r\n')+'\r\n'
 }
 if(typeof module==='object'&&module.exports){module.exports={PRAYERS,dayAt,localEpoch,dayEvents,dueAlarm,calendarText,voiceUrl,keyOf};return}
 const $=id=>document.getElementById(id);
 if(!$('adhanPanel'))return;
 const audio=$('adhanAudio'),status=$('adhanMessage'),offlineStatus=$('adhanOfflineStatus'),checks=[...$('adhanPrayerOptions').querySelectorAll('input')];
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
 const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
 let settings=read(SETTINGS,{});if(!settings||typeof settings!=='object')settings={};
 settings.voice=VOICES.includes(settings.voice)?settings.voice:VOICES[0];
 settings.volume=Math.max(10,Math.min(100,Number(settings.volume)||100));
 settings.prayers=Array.isArray(settings.prayers)?settings.prayers.filter(p=>PRAYERS.includes(p)):[...PRAYERS];
 settings.enabled=settings.enabled===true;settings.enabledAt=Number(settings.enabledAt)||Date.now();
 let schedule=read(SCHEDULE,null),location=null,fetching=false,fetchTurn=0,refreshAt=0,sessionAudio=false,lastDay='',playTurn=0,playing=false,blob='',autoPlaying=false,lockPending=false;
 let knownAudio=new Set(),firedMemory=new Set();
 if(schedule&&(!Array.isArray(schedule.events)||!schedule.timezone||!schedule.key))schedule=null;
 function persist(){write(SETTINGS,settings)}
 $('adhanVoice').value=settings.voice;$('adhanVolume').value=settings.volume;audio.volume=settings.volume/100;
 for(const c of checks)c.checked=settings.prayers.includes(c.value);
 function currentFields(){return {city:$('city').value.trim(),country:$('country').value.trim(),method:$('method').value,school:$('prayerSchool').value}}
 function same(){return !!location&&keyOf(currentFields())===keyOf(location)&&schedule?.key===keyOf(location)}
 function setMessage(message){status.textContent=message}
 function refreshControls(){
  const armed=settings.enabled&&same()&&settings.locationKey===schedule.key;
  $('adhanState').textContent=armed?(sessionAudio?'Enabled':'Enabled · tap to activate audio'):'Off';
  $('adhanState').dataset.enabled=String(armed);
  $('adhanEnable').textContent=armed?(sessionAudio?'Automatic Adhan enabled':'Activate Adhan audio'):'Enable automatic Adhan';
  $('adhanEnable').disabled=armed&&sessionAudio;$('adhanDisable').hidden=!settings.enabled;
  $('adhanStop').disabled=!playing;
  $('adhanNotify').textContent=typeof Notification==='undefined'?'Notifications unavailable':Notification.permission==='granted'?'Device notifications enabled':'Enable device notifications';
  $('adhanNotify').disabled=typeof Notification==='undefined'||Notification.permission==='granted';
 }
 function refreshOffline(){
  const complete=['Fajr','Dhuhr'].every(p=>knownAudio.has(voiceUrl(settings.voice,p)));
  $('adhanSaveAudio').textContent=complete?'Voice saved offline ✓':'Save voice offline';
 }
 async function indexAudio(){
  try{const c=await caches.open(AUDIOCACHE);knownAudio=new Set((await c.keys()).map(k=>k.url));refreshOffline()}catch{}
 }
 indexAudio();
 function clearBlob(){if(blob){URL.revokeObjectURL(blob);blob=''}}
 function finishSound(){
  if(!playing)return;
  playing=false;autoPlaying=false;playTurn++;audio.pause();try{audio.currentTime=0}catch{}clearBlob();
  window.dispatchEvent(new Event('ummah:adhan-end'));refreshControls()
 }
 function stopSound(){finishSound();setMessage('Adhan sound stopped. Automatic alert settings are unchanged.')}
 audio.addEventListener('ended',()=>{finishSound();setMessage('Adhan completed. '+(settings.enabled?'Automatic alerts remain enabled.':'Automatic alerts are off.'))});
 audio.addEventListener('error',()=>{if(playing){finishSound();setMessage('Adhan audio could not be loaded. Check the connection or choose another recording.')}});
 function handleFailure(turn,error){
  if(turn!==playTurn)return;finishSound();sessionAudio=false;refreshControls();
  setMessage(error?.name==='NotAllowedError'?'Your browser blocked automatic sound. Tap Activate Adhan audio to allow it again.':'Adhan audio unavailable. Check your connection or try a saved voice.')
 }
 function startSound(prayer,automatic=false){
  if(playing)finishSound();
  const turn=++playTurn,target=voiceUrl(settings.voice,prayer);
  playing=true;autoPlaying=automatic;refreshControls();
  window.dispatchEvent(new Event('ummah:adhan-start'));
  const play=src=>{
   if(turn!==playTurn){if(src.startsWith('blob:'))URL.revokeObjectURL(src);return}
   clearBlob();if(src.startsWith('blob:'))blob=src;
   audio.src=src;
   audio.play().then(()=>{if(turn!==playTurn)return;sessionAudio=true;refreshControls();setMessage(automatic?'It is time for '+prayer+' Salah · '+location.city+'.':'Playing '+(prayer==='Fajr'?'Fajr ':'')+'Adhan preview. Tap Stop sound when ready.')}).catch(e=>handleFailure(turn,e))
  };
  if(knownAudio.has(target)||navigator.onLine===false){
   (async()=>{try{const r=await (await caches.open(AUDIOCACHE)).match(target);if(r){play(URL.createObjectURL(await r.blob()));return}knownAudio.delete(target);refreshOffline()}catch{}play(target)})()
  }else play(target)
 }
 $('adhanStop').onclick=stopSound;
 $('adhanTest').onclick=()=>startSound('Dhuhr');
 $('adhanTestFajr').onclick=()=>startSound('Fajr');
 $('adhanVoice').onchange=()=>{if(playing)finishSound();settings.voice=$('adhanVoice').value;persist();refreshOffline();setMessage('Selected '+$('adhanVoice').selectedOptions[0].textContent+'. Test either recording before enabling alerts.')};
 $('adhanVolume').oninput=()=>{settings.volume=Number($('adhanVolume').value);audio.volume=settings.volume/100;persist()};
 checks.forEach(c=>c.onchange=()=>{settings.prayers=checks.filter(x=>x.checked).map(x=>x.value);persist();tick()});
 $('adhanEnable').onclick=()=>{
  if(!same()||!schedule.events.some(e=>e.at>Date.now())){setMessage('Set your city and country, select a calculation method, and press Show Times. Wait for the timetable to load before enabling.');return}
  if(!settings.prayers.length){setMessage('Select at least one daily prayer in Prayer alerts.');return}
  if(!settings.enabled||settings.locationKey!==schedule.key){settings.enabled=true;settings.locationKey=schedule.key;settings.enabledAt=Date.now();persist()}
  // An actual sound preview is also a user-initiated media activation.
  startSound('Dhuhr')
 };
 $('adhanDisable').onclick=()=>{settings.enabled=false;persist();if(playing)finishSound();refreshControls();setMessage('Automatic Adhan turned off.')};
 $('adhanNotify').onclick=async()=>{
  if(typeof Notification==='undefined')return;
  try{const perm=await Notification.requestPermission();refreshControls();setMessage(perm==='granted'?'Device notifications enabled. They are shown when the open app detects a prayer time.':'Notifications were not enabled; you can still hear Adhan while the app is active.')}catch{setMessage('Notifications are not supported by this browser.')}
 };
 $('adhanSaveAudio').onclick=async()=>{
  const id=settings.voice,b=$('adhanSaveAudio');b.disabled=true;offlineStatus.textContent='Saving regular and Fajr Adhan…';
  try{
   const c=await caches.open(AUDIOCACHE);
   for(const p of ['Dhuhr','Fajr']){
    const url=voiceUrl(id,p);let r=await c.match(url);
    if(!r){
     const valid=x=>x&&x.status===200&&x.type!=='opaque'&&/(audio|octet-stream|mpeg)/i.test(x.headers.get('content-type')||'');
     try{r=await fetch(url,{mode:'cors'})}catch{r=null}
     if(!valid(r)){const rec=id+(p==='Fajr'?'-fajr':'');r=await fetch('/api/adhan-audio?voice='+encodeURIComponent(rec))}
     if(!valid(r))throw Error('Invalid downloadable recording');
     await c.put(url,r)
    }
    knownAudio.add(url)
   }
   offlineStatus.textContent='Both recordings are saved on this device. Cached prayer times and saved audio can be used offline while the app is active.'
  }catch{offlineStatus.textContent='Could not save both recordings. Check your connection and free storage. Streaming remains available.'}finally{b.disabled=false;refreshOffline()}
 };
 function fireKey(e){return schedule.key+'|'+e.name+'|'+e.date}
 function seen(e){const m=read(FIRED,{});return firedMemory.has(fireKey(e))||!!m?.[fireKey(e)]}
 function mark(e){firedMemory.add(fireKey(e));let m=read(FIRED,{});if(!m||typeof m!=='object')m={};for(const k of Object.keys(m))if(Date.now()-Number(m[k])>3*dayMs)delete m[k];m[fireKey(e)]=Date.now();write(FIRED,m)}
 async function notify(e){
  if(typeof Notification==='undefined'||Notification.permission!=='granted')return;
  const message=e.name+' Salah · '+location.city+', '+location.country;
  try{const reg=await navigator.serviceWorker?.getRegistration();if(reg)await reg.showNotification('It is time for '+e.name,{body:message,icon:'/icon-192.png',tag:'ummah-adhan-'+e.name+'-'+e.date,data:{url:'/#prayer'}});else new Notification('It is time for '+e.name,{body:message,tag:'ummah-adhan-'+e.name+'-'+e.date})}catch{}
 }
 function trigger(e){
  // Across tabs, a single alarm claims the event via a short Web Lock when supported.
  if(lockPending)return;lockPending=true;const loc=schedule.key;
  const claim=()=>{
   if(!same()||!settings.enabled||settings.locationKey!==loc||schedule.key!==loc||seen(e)||Date.now()-e.at>=graceMs)return;
   mark(e);notify(e);startSound(e.name,true)
  };
  if(navigator.locks?.request)navigator.locks.request('ummah-adhan-alarm',claim).catch(()=>{}).finally(()=>{lockPending=false});
  else{try{claim()}finally{lockPending=false}}
 }
 function timeLabel(ms,tz){return new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ms))}
 function clock(ms){let n=Math.max(0,Math.ceil(ms/1000));return [Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')}
 function tick(now=Date.now()){
  if(!same()){
   $('adhanNext').textContent='Next Salah —';$('adhanNextTime').textContent='Load the selected city’s prayer times';$('adhanCountdown').textContent='--:--:--';refreshControls();return
  }
  const tz=schedule.timezone,today=dayAt(now,tz);
  $('adhanLocation').textContent=location.city+', '+location.country+' · '+tz;
  const e=schedule.events.find(e=>e.at>now);
  $('adhanNext').textContent=e?'Next Salah: '+e.name:'Next Salah —';
  $('adhanNextTime').textContent=e?timeLabel(e.at,tz)+(e.date!==today?' · '+new Intl.DateTimeFormat('en-GB',{timeZone:tz,day:'numeric',month:'short'}).format(new Date(e.at)):' · Today'):'Refresh prayer timetable';
  $('adhanCountdown').textContent=e?clock(e.at-now):'--:--:--';
  if(settings.enabled&&settings.locationKey===schedule.key){
   const due=dueAlarm(schedule.events,now,settings.enabledAt,settings.prayers,seen);
   if(due)trigger(due)
  }
  if(lastDay&&today!==lastDay){refreshAt=0;if(typeof window.loadPrayer==='function')window.loadPrayer()}lastDay=today;
  if(now>refreshAt&&!fetching){refreshAt=now+6*3600000;fetchSchedule(location,tz)}
  refreshControls()
 }
 async function fetchSchedule(l,tz,firstDay){
  const key=keyOf(l),turn=++fetchTurn;fetching=true;refreshAt=Date.now()+6*3600000;
  try{
   const p=partsAt(Date.now(),tz),first=new Date(Date.UTC(+p.year,+p.month-1,1)),next=new Date(Date.UTC(+p.year,+p.month,1)),third=new Date(Date.UTC(+p.year,+p.month+1,1)),query=new URLSearchParams({...l,iso8601:'true'});
   const months=await Promise.all([first,next,third].map(async d=>{const res=await fetch('https://api.aladhan.com/v1/calendarByCity/'+d.getUTCFullYear()+'/'+(d.getUTCMonth()+1)+'?'+query);if(!res.ok)throw Error('Timetable unavailable');const data=await res.json();if(data.code!==200||!Array.isArray(data.data))throw Error('Timetable unavailable');return data.data}));
   if(turn!==fetchTurn||!location||keyOf(location)!==key)return;
   const events=months.flat().flatMap(dayEvents).sort((a,b)=>a.at-b.at);
   if(!events.some(e=>e.at>Date.now()))throw Error('No future prayer times');
   schedule={key,timezone:tz,events};write(SCHEDULE,schedule);setMessage(settings.enabled&&settings.locationKey===key?'Automatic Adhan is enabled. Tap Activate if this session has not played sound.':'Prayer timetable ready. Enable automatic Adhan to hear the call at Salah time.');tick()
  }catch{
   if(turn!==fetchTurn)return;
   if(firstDay){const events=dayEvents(firstDay).sort((a,b)=>a.at-b.at);if(events.length&&(!schedule||schedule.key!==key)){schedule={key,timezone:tz,events};write(SCHEDULE,schedule)}}
   if(!schedule||schedule.key!==key||!schedule.events.some(e=>e.at>Date.now()))setMessage('Could not load future prayer times. Check the city and connection.');
   else setMessage('Using saved prayer timetable. Automatic Adhan can still work with saved audio while the app is open.');
   refreshAt=Date.now()+15*60000;tick()
  }finally{if(turn===fetchTurn)fetching=false}
 }
 function accept(data){
  location=data.location;lastDay='';const k=keyOf(location);
  if(settings.enabled&&settings.locationKey!==k){settings.enabled=false;persist();sessionAudio=false}
  if(!schedule||schedule.key!==k){schedule={key:k,timezone:data.day.meta.timezone,events:dayEvents(data.day).sort((a,b)=>a.at-b.at)};write(SCHEDULE,schedule)}
  $('adhanLocation').textContent=location.city+', '+location.country+' · '+data.day.meta.timezone;
  fetchSchedule(location,data.day.meta.timezone,data.day);tick()
 }
 window.addEventListener('ummah:prayer-loading',e=>{
  if(!location||keyOf(e.detail)!==keyOf(location)){fetchTurn++;fetching=false;location=null;sessionAudio=false;if(playing)finishSound();setMessage('Loading your selected location’s timetable…');tick()}
 });
 window.addEventListener('ummah:prayer-times',e=>accept(e.detail));
 window.addEventListener('ummah:prayer-error',e=>{
  if(schedule?.key===keyOf(e.detail)){location=e.detail;setMessage('Network unavailable. Using previously saved prayer times.');tick()}
  else{location=null;setMessage('No prayer timetable available for this location.');tick()}
 });
 for(const id of ['city','country','method','prayerSchool'])$(id).addEventListener('input',()=>{if(!same()){setMessage('Location or calculation settings changed. Press Show Times before arming Adhan.');tick()}});
 window.addEventListener('storage',e=>{if(e.key===SETTINGS){const next=read(SETTINGS,settings);if(next&&typeof next==='object'){settings=next;$('adhanVoice').value=settings.voice;for(const c of checks)c.checked=settings.prayers.includes(c.value);if(!settings.enabled&&autoPlaying)finishSound();refreshControls();tick()}}});
 $('adhanCalendar').onclick=()=>{
  if(!same()){offlineStatus.textContent='Load prayer times first.';return}
  const now=Date.now(),until=now+30*dayMs,events=schedule.events.filter(e=>e.at>now&&e.at<until&&settings.prayers.includes(e.name));
  if(!events.length){offlineStatus.textContent='No upcoming prayer reminders available.';return}
  const url=URL.createObjectURL(new Blob([calendarText(events,location.city+', '+location.country,now)],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='UmmahLight-prayer-reminders.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  offlineStatus.textContent='Downloaded '+events.length+' prayer reminders. Import the file into your calendar and enable its notifications. Calendar alerts use your device’s calendar sound.'
 };
 // Restore saved location offline, even if today's API call cannot complete.
 const initial=currentFields();if(schedule?.key===keyOf(initial)){location=initial;setMessage('Saved prayer timetable available. '+(settings.enabled?'Tap Activate Adhan audio for this session.':'Enable automatic Adhan when ready.'))}
 if(window.ummahPrayerData)accept(window.ummahPrayerData);
 refreshControls();tick();setInterval(tick,1000);
 for(const event of ['focus','pageshow','online'])window.addEventListener(event,()=>{if(event==='online')refreshAt=0;tick()});
 document.addEventListener('visibilitychange',()=>tick());
})(typeof window!=='undefined'?window:globalThis);
