(function(){
'use strict';
const $=id=>document.getElementById(id), root=$('qCampus'), practice=$('qPracticePanel');
if(!root||!practice)return;
const chapNames=['Arabic letters','Joined letters','Disconnected letters (Muqaṭṭaʿāt)','Short vowels (Ḥarakāt)','Tanwīn','Short vowels and tanwīn practice','Long vowels','Madd and līn','Madd and līn practice','Sukūn','Sukūn practice','Shaddah','Shaddah practice','Qur’an words','Double shaddah','Qur’an reading','Qur’an recitation'];
const chapters=times=>times.map((time,i)=>({time,title:chapNames[i]}));
const levels=[
 {id:'foundation',title:'1. Foundation',description:'Start here if you cannot yet read Arabic. Learn all 28 letters, vowel signs and joined words.',practice:105},
 {id:'reading',title:'2. Qur’an reading',description:'Read complete words and verses with a teacher. Listen, pause, repeat and read aloud.',practice:27},
 {id:'tajweed',title:'3. Tajweed',description:'Progress through beginner rules, then practise the 30-day intermediate programme.',practice:10},
 {id:'advanced',title:'4. Advanced Tajweed',description:'Refine articulation, letter qualities and advanced recitation rules.',practice:29},
 {id:'understanding',title:'5. Hifz & meaning',description:'Build memorisation habits and learn the vocabulary and meanings of the Qur’an.',practice:54},
 {id:'islam',title:'6. Islamic studies',description:'Explore Qur’anic reflections, the life of the Prophet ﷺ and the earliest Muslims.'}
];
const courses=[
 {id:'complete-qaida',level:'foundation',title:'Complete Qaida · 17 lessons',teacher:'Rasool Academy',info:'One continuous recording · 5h 25m',desc:'Start with the alphabet and work through all 17 chapters to Qur’an reading. English-supported, with Arabic pronunciation.',video:'3uonJK7HikM',chapters:chapters([0,181,870,1106,1645,2308,3192,3510,4907,6973,7558,11598,12664,14604,15530,16108,16810])},
 {id:'alphabet',level:'foundation',title:'Arabic letters: Alif to Yā',teacher:'Arabic 101',info:'4 recordings · continuous playlist',desc:'Learn the complete alphabet in order, with pronunciation and the way letters join.',queue:['c-7SVieC_04','1AT7IMLcA58','8pfQg26vfaA','LTwCmA6AjdI']},
 {id:'qaida-arabic',level:'foundation',title:'Complete Qaida · Arabic revision',teacher:'Rasool Academy',info:'17 lessons · 5h 22m',desc:'The complete Arabic teaching recording, from individual letters to recitation. Ideal for revision alongside the first course.',video:'xuLBce8GZQs',chapters:chapters([0,380,1037,1249,1755,2388,3243,3543,4911,6955,7509,11533,12583,14502,15409,15954,16630])},
 {id:'ten-short-surahs',level:'reading',title:'Read 10 short surahs, word by word',teacher:'Rasool Academy',info:'One continuous recording · 46 min',desc:'Build reading confidence with ten short surahs, following the teacher word by word with Tajweed.',video:'iFnrgPiulbY'},
 {id:'reading-practice',level:'reading',title:'Qur’an reading along with the teacher',teacher:'Rasool Academy',info:'Continuous playlist',desc:'Listen and follow along with the teacher’s recorded Qur’an reading practice.',playlist:'PLN153pF22YWZVEztQkrrEL2HIlBwVqnOG'},
 {id:'reading-final',level:'reading',title:'Qaida to complete Qur’an verses',teacher:'Rasool Academy',info:'Continuous recording · final chapters',desc:'Practise connected Qur’anic words, doubled letters and full recitation in the final lessons.',video:'3uonJK7HikM',start:14604,chapters:chapters([0,181,870,1106,1645,2308,3192,3510,4907,6973,7558,11598,12664,14604,15530,16108,16810]).slice(13)},
 {id:'tajweed-beginner',level:'tajweed',title:'Tajweed for absolute beginners',teacher:'Arabic 101',info:'Full course playlist',desc:'Learn the first recitation rules with a real instructor before moving to intermediate practice.',playlist:'PL6TlMIZ5ylgqM4Uuu7iAhIeuSdF0v9yxo'},
 {id:'tajweed-30day',level:'tajweed',title:'30-day Tajweed programme',teacher:'Arabic 101',info:'Intermediate · continuous playlist',desc:'A structured sequence of Tajweed skills and demonstrations to study day by day.',playlist:'PL6TlMIZ5ylgoA27YCmZYMCQCX7EUkfyHp'},
 {id:'sun-moon',level:'tajweed',title:'Sun and moon letters',teacher:'Islamic Lessons Made Easy',info:'Focused lesson',desc:'Hear how the Arabic definite article changes in pronunciation with solar and lunar letters.',video:'uae_6YcB31I'},
 {id:'makharij',level:'advanced',title:'Makharij & Ṣifāt masterclass',teacher:'Arabic 101',info:'Full course playlist',desc:'Study where Arabic sounds originate and the qualities that distinguish each letter.',playlist:'PL6TlMIZ5ylgpmlnN3EpkOec0tJ8OJZ5re'},
 {id:'tajweed-advanced',level:'advanced',title:'Advanced Tajweed',teacher:'Arabic 101',info:'Full course playlist',desc:'Strengthen advanced recitation knowledge after mastering the foundation and intermediate courses.',playlist:'PL6TlMIZ5ylgojGi2tiWQnXa2ELsBP36C1'},
 {id:'ten-surahs-hifz',level:'understanding',title:'Memorise 10 short surahs',teacher:'Rasool Academy',info:'One continuous recording · 1h 59m',desc:'Listen to and repeat each word three times, then revise the short surahs with the instructor.',video:'f0S3HBBoQTc'},
 {id:'memorisation',level:'understanding',title:'Listen and repeat for memorisation',teacher:'Rasool Academy',info:'Three-repeat memorisation playlist',desc:'Follow the recorded reciter and repeat the verses aloud as part of your daily Hifz revision.',playlist:'PLN153pF22YWa8mb4tFT0m0b2EKbWLB6mM'},
 {id:'quranic-arabic',level:'understanding',title:'Understand Qur’anic Arabic · Stage 1',teacher:'Arabic 101',info:'Vocabulary & language course playlist',desc:'Build familiarity with frequently occurring Qur’anic words and essential Arabic patterns.',playlist:'PL6TlMIZ5ylgrYBl5c2LGoc1iwTPyYMMYH'},
 {id:'salah-reading',level:'islam',title:'17 essential surahs, du’as & tasbih for Salah',teacher:'Rasool Academy',info:'One continuous recording · 44 min',desc:'Learn the Arabic pronunciation of short surahs, supplications and remembrance used in daily prayer.',video:'Pxh2mmd-Lls'},
 {id:'quran-reflections',level:'islam',title:'Qur’an 30 for 30 · Season 5',teacher:'Yaqeen Institute',info:'Ramadan reflection series',desc:'Explore reflections on the Qur’an, one juzʾ at a time, with guest scholars.',playlist:'PLQ02IYL5pmhE_nz0wDXUMAqKh9GxGXHXo'},
 {id:'seerah',level:'islam',title:'Seerah of Prophet Muhammad ﷺ',teacher:'Shaykh Yasir Qadhi',info:'Lecture series playlist',desc:'Study the Prophet’s life and its historical context, from early Makkah onward.',playlist:'PLAEA99D24CA2F9A8F'},
 {id:'firsts',level:'islam',title:'The Firsts · Forerunners of Islam',teacher:'Dr. Omar Suleiman · Yaqeen Institute',info:'Lecture series playlist',desc:'Learn about the earliest Muslims and examples of faith, character and sacrifice.',playlist:'PLQ02IYL5pmhHFl7j6wPcFTZmlQvRhsejp'}
];
const recommended={'alphabet':'complete-qaida','complete-qaida':'ten-short-surahs','qaida-arabic':'ten-short-surahs','reading-final':'tajweed-beginner','ten-short-surahs':'reading-practice','sun-moon':'tajweed-30day','tajweed-30day':'makharij','tajweed-advanced':'ten-surahs-hifz','quranic-arabic':'salah-reading'};
const byId=id=>courses.find(c=>c.id===id), make=(tag,t,cl)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cl)e.className=cl;return e};
const button=(label,fn,cl='qc-secondary')=>{const b=make('button',label,cl);b.type='button';b.addEventListener('click',fn);return b};
const KEY='ummahlight-video-campus-v1';
let saved={last:null,progress:{}};
try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x&&typeof x==='object'&&x.progress&&typeof x.progress==='object')saved=x}catch{}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(saved))}catch{}}
let level='foundation',current=null,frame=null,player=null,timer=0,apiTimer=0,epoch=0,ready=false,apiLoaded=false;
const go=el=>el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
const timeLabel=t=>{t=Math.max(0,Math.floor(t||0));const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return h?h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'):m+':'+String(s).padStart(2,'0')};
root.innerHTML='<div class="qc-resume" id="qcResume" hidden></div><nav class="qc-levels" id="qcLevels" aria-label="Learning levels"></nav><p class="qc-description" id="qcDescription"></p><section class="qc-player" id="qcPlayer" hidden aria-label="Recorded course player"><div class="qc-player-top"><div><h3 id="qcTitle"></h3><p id="qcTeacher"></p></div><button type="button" class="qc-secondary" id="qcClose">Close player</button></div><div class="qc-video" id="qcVideo"></div><div class="qc-chapter" id="qcChapterRow" hidden><label for="qcChapter">Jump to a chapter</label><select id="qcChapter"></select></div><p id="qcStatus" class="qc-status" role="status"></p><div id="qcPlayerActions" class="qc-actions"></div></section><div id="qcCards" class="qc-cards"></div><div class="qc-level-footer" id="qcLevelFooter"></div>';
function active(){return !$('quranAcademy').hidden&&$('quran').classList.contains('active')&&!root.hidden}
function note(t){$('qcStatus').textContent=t}
function bookmark(){
 if(!current||!player||!ready)return;
 try{
  const t=player.getCurrentTime(),i=player.getPlaylistIndex?.();
  if(Number.isFinite(t)&&t>=0){
   saved.progress[current.id]={time:Math.floor(t),index:Number.isInteger(i)&&i>=0?i:0};
   saved.last=current.id;persist();
  }
 }catch{}
}
function stop(close=true){
 bookmark();epoch++;if(timer)clearInterval(timer);if(apiTimer)clearInterval(apiTimer);timer=apiTimer=0;
 const oldPlayer=player;player=null;ready=false;
 if(oldPlayer)try{oldPlayer.destroy()}catch{}
 if(frame)frame.remove();frame=null;$('qcVideo').replaceChildren();
 if(close){current=null;$('qcPlayer').hidden=true}
 updateResume();
}
function updateResume(){
 const wrap=$('qcResume');wrap.replaceChildren();const c=byId(saved.last);
 wrap.hidden=!c;if(!c)return;
 const p=saved.progress[c.id]||{},desc=make('div');desc.append(make('strong','Continue your learning'),make('span',c.title+(p.time?' · '+timeLabel(p.time):'')));
 wrap.append(desc,button('Resume course',()=>openCourse(c,true),'qc-primary'));
}
function selectLevel(id,scroll=false){
 if(!levels.some(l=>l.id===id))return;
 if(current&&current.level!==id)stop();level=id;
 render();if(scroll)go($('qcLevels'));
}
function render(){
 const l=levels.find(x=>x.id===level),nav=$('qcLevels');nav.replaceChildren();
 for(const item of levels){
  const b=button(item.title,()=>selectLevel(item.id),'qc-level');b.setAttribute('aria-pressed',String(level===item.id));nav.append(b)
 }
 $('qcDescription').textContent=l.description;
 const cards=$('qcCards');cards.replaceChildren();
 courses.filter(c=>c.level===level).forEach(c=>{
  const article=make('article',undefined,'qc-card');
  const text=make('div');text.append(make('h3',c.title),make('p',c.teacher,'qc-author'),make('p',c.info,'qc-info'),make('p',c.desc,'qc-card-desc'));
  const btn=button(saved.progress[c.id]?'Continue watching ▶':'Watch course ▶',()=>openCourse(c,!!saved.progress[c.id]),'qc-primary');
  article.append(text,btn);cards.append(article);
 });
 const footer=$('qcLevelFooter');footer.replaceChildren();
 if(Number.isInteger(l.practice))footer.append(button('Practise this level',()=>openPractice(l.practice)));
 const next=levels[levels.indexOf(l)+1];if(next)footer.append(button('Next level →',()=>selectLevel(next.id,true),'qc-primary'));
 updateResume();
}
function openPractice(i){
 stop();root.hidden=true;practice.hidden=false;
 $('qcWatchTab').setAttribute('aria-pressed','false');$('qcPracticeTab').setAttribute('aria-pressed','true');
 if(Number.isInteger(i))window.ummahTutorCourse?.select(i);go(practice);
}
function openCampus(){
 window.dispatchEvent(new Event('ummah:campus-open'));
 practice.hidden=true;root.hidden=false;$('qcWatchTab').setAttribute('aria-pressed','true');$('qcPracticeTab').setAttribute('aria-pressed','false');render();
}
function attachAPI(f,c,run,resume,requested){
 const attach=()=>{
  if(run!==epoch||!f.isConnected)return;
  try{
   player=new YT.Player(f,{events:{
    onReady:e=>{
     if(run!==epoch)return;ready=true;const p=e.target;
     if(resume&&c.playlist&&requested.index>0)try{p.loadPlaylist({listType:'playlist',list:c.playlist,index:requested.index,startSeconds:requested.time||0})}catch{}
     else if(resume&&c.queue&&requested.index>0)try{p.loadPlaylist(c.queue,requested.index,requested.time||0)}catch{}
     timer=setInterval(bookmark,6000);
    },
    onStateChange:e=>{
     if(run!==epoch)return;
     if(e.data===1){ready=true;if(!timer)timer=setInterval(bookmark,6000);note(c.playlist||c.queue?'Playing your course. The playlist continues to the next recording.':'Playing your course. All remaining chapters continue in this recording.');bookmark()}
     else if(e.data===2)bookmark();
     else if(e.data===0){bookmark();let end=!c.playlist&&!c.queue;try{if(!end){const list=e.target.getPlaylist();end=Array.isArray(list)&&list.length>0&&e.target.getPlaylistIndex()>=list.length-1}}catch{}if(end){if(timer)clearInterval(timer);timer=0;ready=false;delete saved.progress[c.id];persist();note('Course finished. Choose the next course when you are ready.');updateResume()}}
    },
    onError:()=>{if(run===epoch)note('This recording could not play here. Try another course or check your connection.')}
   }});
  }catch{}
 };
 if(window.YT&&typeof window.YT.Player==='function'){attach();return}
 if(!apiLoaded){apiLoaded=true;const script=make('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=()=>{apiLoaded=false;script.remove()};document.head.append(script)}
 let attempts=0;apiTimer=setInterval(()=>{if(run!==epoch||++attempts>=50){clearInterval(apiTimer);apiTimer=0;return}if(window.YT&&typeof window.YT.Player==='function'){clearInterval(apiTimer);apiTimer=0;attach()}},200);
}
function openCourse(c,resume=false,chapterTime=null){
 if(!active())return;
 const adhan=$('adhanAudio');if(adhan&&!adhan.paused){$('qcResume').hidden=false;$('qcResume').textContent='Please wait until the Adhan finishes before playing a course.';return}
 window.dispatchEvent(new Event('ummah:academy-start'));window.dispatchEvent(new Event('ummah:campus-open'));
 stop();current=c;level=c.level;saved.last=c.id;
 const p=resume?saved.progress[c.id]||{}:{};
 const start=chapterTime!==null?chapterTime:Math.max(c.start||0,Number(p.time)||0);
 if(!resume)saved.progress[c.id]={time:start,index:0};
 persist();render();
 $('qcTitle').textContent=c.title;$('qcTeacher').textContent=c.teacher+' · '+c.info;$('qcPlayer').hidden=false;
 const ch=$('qcChapter'),row=$('qcChapterRow');ch.replaceChildren();row.hidden=!c.chapters;
 if(c.chapters){c.chapters.forEach(chapter=>{const o=make('option',timeLabel(chapter.time)+' · '+chapter.title);o.value=String(chapter.time);ch.append(o)});const chosen=c.chapters.filter(x=>x.time<=start).at(-1)||c.chapters[0];ch.value=String(chosen.time)}
 const params=new URLSearchParams({autoplay:'1',playsinline:'1',rel:'0',enablejsapi:'1',origin:location.origin});
 let video=c.video||c.queue?.[0]||'videoseries';
 if(c.playlist){params.set('listType','playlist');params.set('list',c.playlist)}
 if(c.queue)params.set('playlist',c.queue.slice(1).join(','));
 if(start&&(!c.playlist&&!c.queue||!p.index))params.set('start',String(start));
 const f=make('iframe');f.title=c.title+' — '+c.teacher;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';f.src='https://www.youtube-nocookie.com/embed/'+video+'?'+params;
 frame=f;$('qcVideo').replaceChildren(f);
 note(c.playlist||c.queue?'Continuous playlist. If needed, press Play inside the video.':'One continuous video. Choose a chapter to jump ahead without ending the course.');
 const actions=$('qcPlayerActions');actions.replaceChildren(button('Restart course',()=>openCourse(c)));
 const next=byId(recommended[c.id])||courses[courses.indexOf(c)+1];if(next)actions.append(button('Next course →',()=>openCourse(next),'qc-primary'));
 attachAPI(f,c,epoch,resume,{time:start,index:Math.max(0,Number(p.index)||0)});go($('qcPlayer'));
}
$('qcChapter').addEventListener('change',()=>{if(current){const c=current,t=Number($('qcChapter').value);if(player&&ready){try{player.seekTo(t,true);saved.progress[c.id]={time:t,index:0};persist();return}catch{}}openCourse(c,false,t)}});
$('qcClose').addEventListener('click',()=>{stop();render();go($('qcLevels'))});
$('qcWatchTab').addEventListener('click',()=>{openCampus();go(root)});
$('qcPracticeTab').addEventListener('click',()=>openPractice());
window.ummahOpenCampus=()=>{openCampus();go(root)};
['ummah:adhan-start','ummah:nasheed-start'].forEach(evt=>window.addEventListener(evt,()=>stop()));
$('qAudio')?.addEventListener('play',()=>stop());
window.addEventListener('pagehide',bookmark);
document.addEventListener('visibilitychange',()=>{if(document.hidden)bookmark()});
new MutationObserver(()=>{if(!active()&&frame)stop()}).observe($('quran'),{attributes:true,attributeFilter:['class']});
new MutationObserver(()=>{if(!active()&&frame)stop()}).observe($('quranAcademy'),{attributes:true,attributeFilter:['hidden']});
const grid=$('featureGrid');if(grid){
 const b=make('button',undefined,'feature');b.type='button';b.id='qcHome';b.append(make('span','▶','symbol'),make('strong','Qur’an Academy'),make('small','Video courses & practice'));
 b.addEventListener('click',()=>{location.hash='quran';$('qOpenAcademy').click();openCampus()});grid.insertBefore(b,grid.children[1]||null)
}
if(new URLSearchParams(location.search).get('academy')==='1'&&location.hash==='#quran')$('qOpenAcademy').click();
openCampus();
})();
