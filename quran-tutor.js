(function(){
 'use strict';
 const root=document.getElementById('qTutor'),shortcut=document.getElementById('qTutorShortcuts'),course=window.ummahTutorCourse,data=window.ummahTutorData;
 if(!root||!course||!Array.isArray(data)||data.length!==course.lessons.length)return;
 const el=id=>document.getElementById(id);
 root.innerHTML=`
 <div class="qt-heading"><div><p class="qt-kicker">UMMAHLIGHT VOICE TEACHER</p><h3>Listen, follow, practise</h3></div><span class="qt-badge">Free lessons</span></div>
 <div class="qt-progress"><strong id="qtStepLabel">Step 1</strong><span id="qtStepCounter"></span></div><progress id="qtProgress" value="1" max="1" aria-label="Narrated lesson progress"></progress>
 <div class="qt-example" id="qtExample"><div id="qtArabic" class="qt-arabic" lang="ar" dir="rtl" hidden></div><p id="qtExplanation"></p></div>
 <div class="qt-controls"><button type="button" class="qt-secondary" id="qtPrev" aria-label="Previous spoken step">‹</button><button type="button" class="qt-play" id="qtPlay">▶ Play lesson</button><button type="button" class="qt-secondary" id="qtNext" aria-label="Next spoken step">›</button><button type="button" class="qt-secondary" id="qtRepeat">↻ Replay step</button></div>
 <div class="qt-settings"><label><input type="checkbox" id="qtAuto" checked> Continue step by step</label><label>Speed <select id="qtSpeed" aria-label="Teacher playback speed"><option value="0.8">Slow</option><option value="1" selected>Normal</option><option value="1.15">Faster</option></select></label></div>
 <div id="qtDeviceRow" class="qt-practice" hidden><button type="button" id="qtDevice" class="qt-secondary">▶ Arabic practice voice</button><span>Device pronunciation preview</span></div>
 <div id="qtReciteRow" class="qt-practice" hidden><button type="button" id="qtRecite" class="qt-secondary">▶ Hear authentic ayah</button><span id="qtReciteRef"></span></div>
 <div id="qtSurahRow" class="qt-practice" hidden><label for="qtAyah">Practise any ayah</label><select id="qtAyah" aria-label="Choose ayah"></select><button type="button" id="qtSurahPlay" class="qt-secondary">▶ Listen &amp; repeat</button></div>
 <p id="qtStatus" class="qt-status" role="status">Press Play to hear your teacher. Tap any Arabic example below to jump to it.</p>
 <details class="qt-info"><summary>How to learn with audio</summary><p>Listen to the spoken English explanation, follow the highlighted Arabic, then say the example aloud. The English teacher voice is computer-generated. Qur’an ayah playback uses a recording by Mishary Rashid Alafasy, not synthetic recitation. A knowledge check measures understanding, not pronunciation.</p><p>Arabic and Tajweed pronunciation still benefits from feedback from a qualified teacher. Audio recitation is provided using <a href="https://everyayah.com/" target="_blank" rel="noopener">EveryAyah</a>.</p></details>
 <audio id="qtNarration" preload="none" hidden></audio><audio id="qtAuthentic" preload="none" hidden></audio>`;
 let index=-1,step=0,playing=false,mode='recorded',generation=0,utterance=null,reciting=false,seekPending=null,voiceTimer=null,reciteRound=0;
 const narration=el('qtNarration'),reciter=el('qtAuthentic'),play=el('qtPlay'),status=el('qtStatus'),auto=el('qtAuto'),speed=el('qtSpeed');
 const get=()=>data[index],current=()=>get()?.steps[step];
 const setStatus=text=>status.textContent=text;
 const rate=()=>Number(speed.value)||1;
 const speakAvailable=()=>('speechSynthesis' in window)&&typeof window.SpeechSynthesisUtterance==='function';
 const active=()=>!el('quranAcademy').hidden&&el('quran').classList.contains('active');
 const store=()=>{try{localStorage.setItem('ummahlight-tutor-step',JSON.stringify({index,step}));}catch{}};
 function changeButtons(){play.textContent=playing?'Ⅱ Pause teacher':(step===0?'▶ Play lesson':'▶ Play from this step');el('qtPrev').disabled=step===0;el('qtNext').disabled=step===get().steps.length-1;}
 function show(n,scroll=false){
   const lesson=get();if(!lesson)return;step=Math.max(0,Math.min(n,lesson.steps.length-1));const s=current();
   el('qtStepLabel').textContent=s.title;el('qtStepCounter').textContent=(step+1)+' / '+lesson.steps.length;
   el('qtProgress').max=lesson.steps.length;el('qtProgress').value=step+1;
   const ar=el('qtArabic');ar.hidden=!s.ar;ar.textContent=s.ar||'';el('qtExplanation').textContent=s.text;
   el('qtDeviceRow').hidden=!devicePhrase(s);el('qtReciteRow').hidden=!s.verse;el('qtReciteRef').textContent=s.verse?'Qur’an '+s.verse.join(':'):'';
   document.querySelectorAll('#qLessonContent .q-letter-card').forEach((card,i)=>{card.classList.toggle('qt-current',i===s.card);if(i===s.card)card.setAttribute('aria-current','step');else card.removeAttribute('aria-current')});
   if(s.quiz&&scroll)el('qQuizOptions')?.scrollIntoView({block:'nearest',behavior:'smooth'});
   changeButtons();store();
 }
 const arabicNames={'ا':'أَلِفْ','ب':'بَاءْ','ت':'تَاءْ','ث':'ثَاءْ','ج':'جِيمْ','ح':'حَاءْ','خ':'خَاءْ','د':'دَالْ','ذ':'ذَالْ','ر':'رَاءْ','ز':'زَايْ','س':'سِينْ','ش':'شِينْ','ص':'صَادْ','ض':'ضَادْ','ط':'طَاءْ','ظ':'ظَاءْ','ع':'عَيْنْ','غ':'غَيْنْ','ف':'فَاءْ','ق':'قَافْ','ك':'كَافْ','ل':'لَامْ','م':'مِيمْ','ن':'نُونْ','ه':'هَاءْ','و':'وَاوْ','ي':'يَاءْ'};
 function devicePhrase(s){
   if(!s?.ar||s.verse)return '';
   if(arabicNames[s.ar])return arabicNames[s.ar];
   // Restrict the device preview to artificial vowel drills; never synthesize a Qur’an verse.
   if(/^(Harakat · Short Vowels|.* · vowel practice)$/.test(get().title)&&/^[ابتثجحخدذرزسشصضطظعغفقكلمنهوي][َُِ]$/u.test(s.ar))return s.ar;
   return '';
 }
 el('qtDevice').addEventListener('click',()=>{
   const phrase=devicePhrase(current());if(!phrase||!speakAvailable()||!claim())return;
   pauseTeacher();stopRecite();const voice=window.speechSynthesis.getVoices().find(v=>/^ar(?:-|$)/i.test(v.lang));
   if(!voice){setStatus('No Arabic voice is installed on this device. The spoken English spelling is still available.');return}
   const u=new SpeechSynthesisUtterance(phrase);utterance=u;u.voice=voice;u.lang=voice.lang;u.rate=.8;
   u.onend=()=>{utterance=null;setStatus('Arabic device preview finished. Check pronunciation with a qualified teacher.')};u.onerror=()=>{utterance=null;setStatus('Arabic device voice could not play.')};
   setStatus('Playing an Arabic device pronunciation preview, not Qur’an recitation.');window.speechSynthesis.speak(u);
 });
 function stopSpeech(){clearTimeout(voiceTimer);voiceTimer=null;if(utterance&&speakAvailable()){utterance.onend=null;utterance.onerror=null;window.speechSynthesis.cancel()}utterance=null;}
 function pauseTeacher(){generation++;playing=false;seekPending=null;narration.pause();stopSpeech();changeButtons()}
 function stopRecite(){reciteRound++;reciting=false;reciter.pause();el('qtRecite').textContent='▶ Hear authentic ayah';el('qtSurahPlay').textContent='▶ Listen & repeat'}
 function stopAll(msg){if(index<0)return;pauseTeacher();stopRecite();if(msg)setStatus(msg)}
 function claim(){if(!active())return false;const adhan=el('adhanAudio');if(adhan&&!adhan.paused){setStatus('Please wait until the Adhan finishes.');return false}window.dispatchEvent(new Event('ummah:academy-start'));return true}
 function stepEnd(){
   if(!playing)return;
   if(auto.checked&&step<get().steps.length-1){show(step+1);if(mode==='device')speakStep();return}
   pauseTeacher();setStatus(step===get().steps.length-1?'Spoken lesson finished. Answer the knowledge check below.':'Step complete. Replay or move to the next example.');
 }
 function speakStep(){
   if(!speakAvailable()){pauseTeacher();setStatus('Audio is unavailable. Check your connection, or read the written explanation.');return}
   const token=generation;const s=current(),u=new SpeechSynthesisUtterance(s.speech);utterance=u;u.lang='en-US';u.rate=rate();
   const voices=window.speechSynthesis.getVoices();const voice=voices.find(v=>v.lang==='en-US'&&v.localService)||voices.find(v=>v.lang.startsWith('en'));if(voice)u.voice=voice;
   u.onend=()=>{if(token!==generation||!playing)return;utterance=null;stepEnd()};u.onerror=event=>{if(token===generation&&playing){pauseTeacher();setStatus('Your device voice is unavailable. Try again while connected.')}};
   setStatus('Using your device’s English teacher voice.');window.speechSynthesis.speak(u)
 }
 function start(fromStep=true){
   if(!claim())return;stopRecite();pauseTeacher();playing=true;changeButtons();const token=generation;
   if(mode==='device'){speakStep();return}
   narration.playbackRate=rate();const startAt=current().start;
   try{narration.currentTime=startAt;seekPending=null}catch{seekPending=startAt}
   setStatus('Teacher speaking. Follow the Arabic example.');
   narration.play().catch(()=>{if(token!==generation||!playing)return;mode='device';stopSpeech();speakStep()});
 }
 function go(n,autoplay=false){pauseTeacher();stopRecite();show(n);try{narration.currentTime=current().start}catch{};setStatus(current().quiz?'Complete the knowledge check below.':'Ready. Press Play or choose another example.');if(autoplay)start()}
 narration.addEventListener('loadedmetadata',()=>{if(seekPending!==null){try{narration.currentTime=seekPending}catch{}seekPending=null}});
 narration.addEventListener('timeupdate',()=>{
   if(!playing||mode!=='recorded'||narration.seeking)return;
   const now=narration.currentTime,steps=get().steps;
   // The short silence after each cue provides a visual transition.
   if(!auto.checked&&now>=current().end-.055){stepEnd();return}
   if(auto.checked){let found=step;while(found+1<steps.length&&now>=steps[found+1].start-.025)found++;if(found!==step)show(found)}
 });
 narration.addEventListener('ended',()=>{if(playing&&mode==='recorded'){show(get().steps.length-1);pauseTeacher();setStatus('Spoken lesson finished. Answer the knowledge check below.')}});
 narration.addEventListener('error',()=>{if(playing&&mode==='recorded'){mode='device';speakStep()}});
 play.addEventListener('click',()=>{if(playing){pauseTeacher();setStatus('Paused. Press Play to hear this step again.')}else start()});
 el('qtPrev').addEventListener('click',()=>go(step-1,playing));el('qtNext').addEventListener('click',()=>go(step+1,playing));el('qtRepeat').addEventListener('click',()=>{go(step);start()});
 speed.addEventListener('change',()=>{narration.playbackRate=rate();if(playing&&mode==='device'){pauseTeacher();start()}});
 function playVerse(s,a,twice=false){
    if(reciting){stopRecite();setStatus('Ayah playback stopped.');return}
    if(!claim())return;pauseTeacher();stopRecite();reciting=true;const run=reciteRound;
    const path=String(s).padStart(3,'0')+String(a).padStart(3,'0');reciter.src='https://everyayah.com/data/Alafasy_128kbps/'+path+'.mp3';
    let times=twice?2:1;el('qtRecite').textContent='■ Stop ayah';el('qtSurahPlay').textContent='■ Stop ayah';
    const message=()=>setStatus('Listening to Mishary Rashid Alafasy · Qur’an '+s+':'+a+(times>1?' · repeats twice':'')+'. Repeat after the reciter.');
    reciter.onended=()=>{if(run!==reciteRound)return;times--;if(times>0){reciter.currentTime=0;reciter.play().catch(()=>{stopRecite();setStatus('Tap Listen to replay the ayah.')})}else{stopRecite();setStatus('Ayah finished. Now repeat aloud, or replay it.')}};
    reciter.onerror=()=>{if(run===reciteRound){stopRecite();setStatus('Recitation could not load. Check your internet connection and try again.')}};
    message();reciter.play().catch(()=>{if(run===reciteRound){stopRecite();setStatus('Recitation could not start. Try again.')}});
 }
 el('qtRecite').addEventListener('click',()=>{if(current().verse)playVerse(...current().verse)});
 el('qtSurahPlay').addEventListener('click',()=>{if(get().surah)playVerse(get().surah[0],Number(el('qtAyah').value),true)});
 function bindCards(){
   document.querySelectorAll('#qLessonContent .q-letter-card').forEach((card,i)=>{
      const at=get().steps.findIndex(s=>s.card===i);if(at<0)return;
      card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','Hear '+card.textContent.trim());
      const activate=()=>{go(at);start();root.scrollIntoView({block:'nearest',behavior:'smooth'})};
      card.addEventListener('click',activate);card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate()}});
   })
 }
 function load(detail){
   if(index>=0){pauseTeacher();stopRecite()}
   index=detail.index;step=0;mode='recorded';let saved;try{saved=JSON.parse(localStorage.getItem('ummahlight-tutor-step')||'null')}catch{}
   if(saved?.index===index&&Number.isInteger(saved.step))step=Math.max(0,Math.min(saved.step,get().steps.length-1));
   narration.src='tutor-audio/'+(index+1)+'.mp3';narration.preload='none';bindCards();show(step);
   const surah=get().surah;el('qtSurahRow').hidden=!surah;el('qtAyah').replaceChildren();if(surah)for(let a=1;a<=surah[1];a++){const o=document.createElement('option');o.value=String(a);o.textContent='Ayah '+a;el('qtAyah').append(o)}
   setStatus('Press Play to hear your teacher. Tap any Arabic example below to jump to it.');
 }
 shortcut.innerHTML='<label for="qtLessonSelect">Choose a lesson</label><div class="qt-jump"><select id="qtLessonSelect"></select><button type="button" id="qtAlphabet" class="qt-secondary">28 letters</button><button type="button" id="qtSunMoon" class="qt-secondary">Sun &amp; Moon</button><button type="button" id="qtResume" class="qt-secondary">Next unfinished</button></div>';
 const picker=el('qtLessonSelect');course.lessons.forEach((l,i)=>{let o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+'. '+l.title;picker.append(o)});
 const jump=i=>{course.select(i);root.scrollIntoView({block:'start',behavior:'smooth'})};
 picker.addEventListener('change',()=>jump(Number(picker.value)));el('qtAlphabet').addEventListener('click',()=>jump(data.findIndex(l=>l.title.startsWith('Complete Arabic Alphabet'))));el('qtSunMoon').addEventListener('click',()=>jump(data.findIndex(l=>l.title==='Solar and Lunar Lām')));
 el('qtResume').addEventListener('click',()=>{const done=course.completed();const i=data.findIndex((_,j)=>!done.includes(j));jump(i<0?0:i)});
 window.addEventListener('ummah:tutor-lesson',e=>{load(e.detail);picker.value=String(e.detail.index)});
 for(const name of ['ummah:adhan-start','ummah:nasheed-start'])window.addEventListener(name,()=>stopAll('Voice teacher paused for other audio.'));
 // Stop teacher if the regular reader begins playing, or the user navigates away.
 el('qAudio')?.addEventListener('play',()=>stopAll('Voice teacher paused for Qur’an recitation.'));
 new MutationObserver(()=>{if(!active())stopAll('Voice teacher paused.')}).observe(el('quran'),{attributes:true,attributeFilter:['class']});
 new MutationObserver(()=>{if(!active())stopAll('Voice teacher paused.')}).observe(el('quranAcademy'),{attributes:true,attributeFilter:['hidden']});
 load(course.current());picker.value=String(index);
})();
