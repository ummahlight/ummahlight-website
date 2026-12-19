(function(){
'use strict';
const root=document.getElementById('qTutor'),short=document.getElementById('qTutorShortcuts'),course=window.ummahTutorCourse,data=window.ummahTutorData,videos=window.ummahTeacherVideos;
if(!root||!course||!Array.isArray(data)||data.length!==course.lessons.length||!videos)return;
const $=id=>document.getElementById(id),make=(tag,text,cl)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cl)e.className=cl;return e};
let index=-1,step=0,videoFrame=null,reciteToken=0,reciting=false,practiceAnswers=[],practiceQuestions=[],revealed=false;
root.innerHTML=`
<div class="qt-heading"><div><p class="qt-kicker">UMMAHLIGHT LEARNING STUDIO</p><h3>Study with real teachers</h3></div><span class="qt-badge">Free study</span></div>
<div class="qt-teacher" id="qtTeacher">
  <div class="qt-teacher-top"><div><strong>Recorded lesson</strong><small>Listen to an actual instructor, then practise below.</small></div></div>
  <label for="qtVideoSelect">Choose a recorded lesson</label><select id="qtVideoSelect"></select>
  <div class="qt-video-meta" id="qtVideoMeta"></div><div id="qtVideoSlot" class="qt-video-slot"><div class="qt-video-placeholder">Watch the lesson here without leaving UmmahLight.</div></div>
  <div class="qt-video-actions"><button type="button" id="qtWatch" class="qt-play">▶ Watch teacher</button><button type="button" id="qtStopVideo" class="qt-secondary" hidden>Stop video</button><a id="qtVideoSource" target="_blank" rel="noopener noreferrer">Open original video ↗</a></div>
  <small class="qt-source-note">Original public video, supplied by its named creator. Internet required; if embedding is restricted, use the original video link.</small>
</div>
<div id="qtAlphabetAudio" class="qt-human-audio" hidden><strong>Listen to the Arabic alphabet</strong><p>Recorded alphabet pronunciation. Listen to the whole sequence and repeat along; it is not synchronised with individual tiles.</p><audio id="qtAlphabetRecording" controls preload="none" src="https://upload.wikimedia.org/wikipedia/commons/8/8f/Arabic_alphabets.ogg"></audio><small><a href="https://commons.wikimedia.org/wiki/File:Arabic_alphabets.ogg" target="_blank" rel="noopener noreferrer">Arabic alphabets.ogg</a> · Atef1975, Wikimedia Commons · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a> · Unmodified recording</small></div>
<div id="qtPath" class="qt-path" hidden></div>
<div class="qt-progress"><strong id="qtStepLabel"></strong><span id="qtStepCounter"></span></div><progress id="qtProgress" value="1" max="1" aria-label="Lesson study progress"></progress>
<div class="qt-example"><div id="qtArabic" class="qt-arabic" lang="ar" dir="rtl" hidden></div><p id="qtExplanation"></p></div>
<div class="qt-controls qt-study-controls"><button type="button" class="qt-secondary" id="qtPrev" aria-label="Previous study step">‹ Previous</button><button type="button" class="qt-play" id="qtNext" aria-label="Next study step">Next example ›</button></div>
<div id="qtReciteRow" class="qt-practice" hidden><button type="button" id="qtRecite" class="qt-secondary">▶ Listen to ayah</button><span id="qtReciteRef"></span></div>
<div id="qtSurahRow" class="qt-practice" hidden><label for="qtAyah">Choose ayah</label><select id="qtAyah"></select><button id="qtSurahPlay" class="qt-secondary" type="button">▶ Listen twice</button></div>
<div id="qtQariRow" class="qt-practice" hidden><label for="qtQari">Real reciter</label><select id="qtQari"><option value="Husary_Muallim_128kbps">Mahmoud Khalil Al-Husary · teaching style</option><option value="Alafasy_128kbps">Mishary Rashid Alafasy</option></select></div>
<p id="qtStatus" class="qt-status" role="status">Watch, read, repeat and check your knowledge.</p>
<section id="qtFoundation" class="qt-foundation" hidden>
  <h4>Today’s learning goal</h4><p id="qtGoal"></p><p id="qtMethod"></p>
  <div class="qt-train-head"><h4>Read before revealing</h4><button type="button" id="qtToggleLabels" class="qt-secondary">Reveal answers</button></div>
  <p class="qt-source-note">Tap a card to reveal its reading guide. Repeat each example aloud three times.</p><div id="qtDrills" class="qt-drill-grid"></div>
  <h4>Quick practice test</h4><p class="qt-source-note">Check recognition and written rules. This does not automatically grade pronunciation.</p><div id="qtQuestions"></div><p id="qtPracticeScore" role="status"></p><button class="qt-secondary" type="button" id="qtResetTest">Try the practice test again</button>
</section>
<details class="qt-info"><summary>More free learning resources</summary><ul><li><a href="https://academy.arabic101.org/courses/how-to-read-arabic-basics/" target="_blank" rel="noopener noreferrer">Arabic 101 · Arabic literacy course</a></li><li><a href="https://rasoolacademy.com/" target="_blank" rel="noopener noreferrer">Rasool Academy · free recorded Qaida lessons</a></li><li><a href="https://www.open.edu/openlearn/education-development/introduction-arabic" target="_blank" rel="noopener noreferrer">Open University · Introduction to Arabic</a></li><li><a href="https://everyayah.com/" target="_blank" rel="noopener noreferrer">EveryAyah · authentic audio recitations</a></li></ul><p>Independent resources belong to their respective creators. Original UmmahLight exercises are separate. For accurate Tajweed, match what a qualified teacher demonstrates and seek feedback on your own pronunciation.</p></details>
<audio id="qtAuthentic" preload="none" hidden></audio>`;
const reciter=$('qtAuthentic'),alphabet=$('qtAlphabetRecording'),status=$('qtStatus'),picker=$('qtVideoSelect');
const get=()=>data[index],cur=()=>get()?.steps[step],active=()=>!$('quranAcademy').hidden&&$('quran').classList.contains('active');
function say(t){status.textContent=t}
function save(){try{localStorage.setItem('ummahlight-tutor-step',JSON.stringify({index,step}))}catch{}}
function stopVideo(){if(videoFrame){videoFrame.remove();videoFrame=null}$('qtVideoSlot').replaceChildren(make('div','Watch the lesson here without leaving UmmahLight.','qt-video-placeholder'));$('qtStopVideo').hidden=true}
function stopRecite(){reciteToken++;reciting=false;reciter.pause();$('qtRecite').textContent='▶ Listen to ayah';$('qtSurahPlay').textContent='▶ Listen twice'}
function stopAll(msg){stopVideo();stopRecite();alphabet.pause();if(msg)say(msg)}
function claim(){if(!active())return false;const adhan=$('adhanAudio');if(adhan&&!adhan.paused){say('Please wait for the Adhan to finish.');return false}window.dispatchEvent(new Event('ummah:academy-start'));return true}
function show(n){
 const l=get();if(!l)return;step=Math.max(0,Math.min(n,l.steps.length-1));const s=cur();
 $('qtStepLabel').textContent=s.title;$('qtStepCounter').textContent=(step+1)+' / '+l.steps.length;$('qtProgress').max=l.steps.length;$('qtProgress').value=step+1;$('qtArabic').hidden=!s.ar;$('qtArabic').textContent=s.ar||'';$('qtExplanation').textContent=s.text;
 $('qtPrev').disabled=step===0;$('qtNext').disabled=step===l.steps.length-1;$('qtReciteRow').hidden=!s.verse;$('qtReciteRef').textContent=s.verse?'Qur’an '+s.verse.join(':'):'';$('qtQariRow').hidden=!s.verse&&!l.surah;
 document.querySelectorAll('#qLessonContent .q-letter-card').forEach((card,j)=>{card.classList.toggle('qt-current',j===s.card);if(j===s.card)card.setAttribute('aria-current','step');else card.removeAttribute('aria-current')});
 save();
}
function chooseVideo(){
 stopVideo();const v=videos[picker.value];if(!v)return;
 $('qtVideoMeta').textContent=v.teacher+' · '+v.title;
 $('qtVideoSource').href='https://www.youtube.com/watch?v='+v.id+(v.start?'&t='+v.start+'s':'');
}
$('qtWatch').addEventListener('click',()=>{const v=videos[picker.value];if(!v||!claim())return;stopAll();const frame=document.createElement('iframe');frame.title=v.title+' · '+v.teacher;frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
 const params=new URLSearchParams({autoplay:'1',rel:'0',playsinline:'1'});if(v.start)params.set('start',String(v.start));if(v.end)params.set('end',String(v.end));
 frame.src='https://www.youtube-nocookie.com/embed/'+v.id+'?'+params.toString();videoFrame=frame;$('qtVideoSlot').replaceChildren(frame);$('qtStopVideo').hidden=false;say('Recorded lesson opened. Use the player’s Play button if playback does not start.');});
$('qtStopVideo').addEventListener('click',()=>{stopVideo();say('Video stopped. Continue with the practice exercises.')});picker.addEventListener('change',chooseVideo);
alphabet.addEventListener('play',()=>{if(!claim()){alphabet.pause();return}stopRecite();stopVideo();say('Listen to the recorded alphabet and repeat each letter.')});alphabet.addEventListener('error',()=>say('Alphabet recording could not load. Use the recorded teacher lesson instead.'));
function playVerse(s,a,twice=false){
 if(reciting){stopRecite();say('Recitation stopped.');return}
 if(!claim())return;stopAll();reciting=true;const run=reciteToken,folder=$('qtQari').value;const path=String(s).padStart(3,'0')+String(a).padStart(3,'0');let count=twice?2:1;
 reciter.src='https://everyayah.com/data/'+folder+'/'+path+'.mp3';
 $('qtRecite').textContent='■ Stop ayah';$('qtSurahPlay').textContent='■ Stop ayah';
 const message=()=>say('Listening to '+$('qtQari').selectedOptions[0].textContent+' · '+s+':'+a+(count>1?' · repeats twice':'')+'. Repeat after the reciter.');
 const fail=()=>{if(run!==reciteToken)return;stopRecite();say('Recitation could not load. Try another reciter or check your connection.')};
 reciter.onended=()=>{if(run!==reciteToken)return;if(--count>0){reciter.currentTime=0;reciter.play().catch(fail)}else{stopRecite();say('Ayah finished. Repeat aloud or listen again.')}};
 reciter.onerror=fail;message();reciter.play().catch(fail);
}
$('qtRecite').addEventListener('click',()=>{if(cur()?.verse)playVerse(...cur().verse)});
$('qtSurahPlay').addEventListener('click',()=>{if(get()?.surah)playVerse(get().surah[0],Number($('qtAyah').value),true)});
$('qtPrev').addEventListener('click',()=>{stopRecite();show(step-1)});$('qtNext').addEventListener('click',()=>{stopRecite();show(step+1);if(cur().quiz)$('qQuizOptions')?.scrollIntoView({block:'nearest',behavior:'smooth'})});
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const n=Math.floor(Math.random()*(i+1));[a[i],a[n]]=[a[n],a[i]]}return a}
function test(){
 const f=get().foundation;practiceQuestions=f?.checks||[];practiceAnswers=Array(practiceQuestions.length).fill(null);const host=$('qtQuestions');host.replaceChildren();
 practiceQuestions.forEach((q,i)=>{
   const box=make('div',undefined,'qt-question');box.append(make('strong',(i+1)+'. '+q[0]));
   const opts=make('div',undefined,'qt-answer-row'),feedback=make('p','','qt-question-feedback');
   shuffle(q.slice(1).map((label,j)=>({label,correct:j===0}))).forEach(o=>{
      const b=make('button',o.label,'qt-secondary');b.type='button';b.addEventListener('click',()=>{
        practiceAnswers[i]=o.correct;for(const x of opts.children){x.classList.remove('qt-answer-correct','qt-answer-wrong');x.setAttribute('aria-pressed','false')}
        b.setAttribute('aria-pressed','true');b.classList.add(o.correct?'qt-answer-correct':'qt-answer-wrong');feedback.textContent=o.correct?'Correct. Well done.':'Not quite. Review the example and try again.';
        const score=practiceAnswers.filter(x=>x===true).length;$('qtPracticeScore').textContent=score+' of '+practiceQuestions.length+' correct'+(score===practiceQuestions.length?' · All correct!':'');});
      opts.append(b);
   });box.append(opts,feedback);host.append(box)
 });$('qtPracticeScore').textContent='0 of '+practiceQuestions.length+' correct'
}
function renderFoundation(){
 const f=get().foundation;$('qtFoundation').hidden=!f;if(!f)return;
 $('qtGoal').textContent=f.goal;$('qtMethod').textContent=f.method;const grid=$('qtDrills');grid.replaceChildren();revealed=false;$('qtToggleLabels').textContent='Reveal answers';
 f.drill.forEach(([ar,label])=>{const b=make('button',undefined,'qt-drill-card');b.type='button';b.setAttribute('aria-expanded','false');const glyph=make('b',ar);glyph.lang='ar';glyph.dir='rtl';const note=make('small',label);note.hidden=true;b.append(glyph,note,make('span','Tap to reveal','qt-drill-hint'));b.addEventListener('click',()=>{note.hidden=!note.hidden;b.setAttribute('aria-expanded',String(!note.hidden));b.querySelector('span').textContent=note.hidden?'Tap to reveal':'Tap to hide'});grid.append(b)});
 test();
}
$('qtToggleLabels').addEventListener('click',()=>{revealed=!revealed;$('qtToggleLabels').textContent=revealed?'Hide answers':'Reveal answers';$('qtDrills').querySelectorAll('button').forEach(b=>{b.querySelector('small').hidden=!revealed;b.querySelector('span').textContent=revealed?'Tap to hide':'Tap to reveal';b.setAttribute('aria-expanded',String(revealed))})});
$('qtResetTest').addEventListener('click',test);
function bindCards(){
 document.querySelectorAll('#qLessonContent .q-letter-card').forEach((card,i)=>{
   const at=get().steps.findIndex(s=>s.card===i);if(at<0)return;card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','Study '+card.textContent.trim());
   const focus=()=>{stopRecite();show(at);$('qtStepLabel').scrollIntoView({block:'center',behavior:'smooth'})};
   card.addEventListener('click',focus);card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();focus()}})
 });
}
function load(detail){
 stopAll();index=detail.index;step=0;let saved;try{saved=JSON.parse(localStorage.getItem('ummahlight-tutor-step')||'null')}catch{}
 if(saved?.index===index&&Number.isInteger(saved.step))step=Math.max(0,Math.min(saved.step,get().steps.length-1));
 const l=get();picker.replaceChildren();(l.videos||[]).forEach(key=>{const v=videos[key];if(!v)return;const o=make('option',v.title);o.value=key;picker.append(o)});$('qtTeacher').hidden=picker.options.length===0;if(picker.options.length)chooseVideo();
 $('qtAlphabetAudio').hidden=!l.alphabetAudio;const path=$('qtPath');path.hidden=l.master===undefined;path.replaceChildren();if(l.master!==undefined){path.append(make('strong','Letter '+(l.master+1)+' of 28'));const b=make('button',l.master===27?'Review short vowels →':'Next letter →','qt-secondary');b.type='button';b.addEventListener('click',()=>jump(l.master===27?3:index+1));path.append(b)}
 const surah=l.surah;$('qtSurahRow').hidden=!surah;$('qtAyah').replaceChildren();if(surah)for(let i=1;i<=surah[1];i++){const o=make('option','Ayah '+i);o.value=String(i);$('qtAyah').append(o)}
 bindCards();show(step);renderFoundation();say('Watch the recorded teacher when available, read the examples and check your knowledge.');
}
short.innerHTML='<div class="qt-start"><button type="button" id="qtStartMaster" class="qt-play">Start with Alif →</button><button type="button" id="qtAlphabet" class="qt-secondary">All 28 letters</button><button type="button" id="qtSunMoon" class="qt-secondary">Sun &amp; Moon</button></div><div class="qt-letter-picker"><label for="qtLetterSelect">Individual letter masterclass</label><select id="qtLetterSelect"></select></div><label for="qtLessonSelect">All academy lessons</label><div class="qt-jump"><select id="qtLessonSelect"></select><button type="button" id="qtResume" class="qt-secondary">Next unfinished lesson</button></div>';
const lessons=$('qtLessonSelect'),letters=$('qtLetterSelect');const prompt=make('option','Choose a letter…');prompt.value='';letters.append(prompt);
course.lessons.forEach((l,i)=>{const o=make('option',(i+1)+'. '+l.title);o.value=String(i);lessons.append(o);if(data[i].master!==undefined){const letter=make('option',l.title);letter.value=String(i);letters.append(letter)}});
function jump(i){if(i<0)return;course.select(i);root.scrollIntoView({block:'start',behavior:'smooth'})}
const find=t=>data.findIndex(l=>l.title.startsWith(t));
$('qtStartMaster').addEventListener('click',()=>jump(data.findIndex(l=>l.master===0)));$('qtAlphabet').addEventListener('click',()=>jump(find('Complete Arabic Alphabet')));$('qtSunMoon').addEventListener('click',()=>jump(find('Solar and Lunar Lām')));$('qtResume').addEventListener('click',()=>{const done=course.completed();const next=data.findIndex((_,i)=>!done.includes(i));jump(next<0?0:next)});
lessons.addEventListener('change',()=>jump(Number(lessons.value)));letters.addEventListener('change',()=>{if(letters.value!=='')jump(Number(letters.value))});
window.addEventListener('ummah:tutor-lesson',e=>{load(e.detail);lessons.value=String(index);letters.value=get().master!==undefined?String(index):''});
for(const evt of ['ummah:adhan-start','ummah:nasheed-start'])window.addEventListener(evt,()=>stopAll('Lesson media paused for other audio.'));
$('qAudio')?.addEventListener('play',()=>stopAll('Lesson media paused for Qur’an reader.'));
new MutationObserver(()=>{if(!active())stopAll()}).observe($('quran'),{attributes:true,attributeFilter:['class']});
new MutationObserver(()=>{if(!active())stopAll()}).observe($('quranAcademy'),{attributes:true,attributeFilter:['hidden']});
load(course.current());lessons.value=String(index);letters.value=get().master!==undefined?String(index):'';
})();
