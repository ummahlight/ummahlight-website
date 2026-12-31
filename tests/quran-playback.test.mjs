import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
// The current player is a continuous full-surah implementation, not the former
// split ayah/smooth player. Exercise its actual ended handler rather than obsolete names.
const finish=html.match(/function finishChapterQ\(\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(finish);
function runFinish(overrides={}){
 const events=[];
 const context={
  activeQ:true,switchingQ:false,qPlayer:{ended:true,currentTime:12},chapter:112,repeatModeQ:'auto',
  roundQ:1,offsetQ:12,lastSaveQ:2,changeQ:(...a)=>events.push(['change',...a]),
  completeQ:m=>events.push(['complete',m]),labelQ:()=>'Test surah',markQ:i=>events.push(['mark',i]),
  $:()=>({value:0}),saveQ:()=>events.push(['save']),startQ:()=>events.push(['start']),...overrides
 };
 vm.runInNewContext(finish+'\nfinishChapterQ()',context);
 return {events,context};
}
test('Continuous playback advances through every remaining surah, then stops',()=>{
 for(let chapter=1;chapter<114;chapter++)assert.deepEqual(runFinish({chapter}).events,[['change',chapter+1,true]]);
 assert.match(runFinish({chapter:114}).events[0][1],/Completed the Qur’an/);
});
test('Every finite repeat count stops at exactly the requested round',()=>{
 for(const count of [1,2,3,5,7,10,20,30,33,40,50,70,99,100]){
  if(count>1){const {events,context}=runFinish({repeatModeQ:String(count),roundQ:count-1});assert.equal(context.roundQ,count);assert.equal(context.qPlayer.currentTime,0);assert.deepEqual(events,[['mark',-1],['save'],['start']]);}
  const {events}=runFinish({repeatModeQ:String(count),roundQ:count});assert.equal(events[0][0],'complete');
 }
});
test('Duplicate or stale ended signals do not advance while switching or paused',()=>{
 for(const state of [{switchingQ:true},{activeQ:false},{qPlayer:{ended:false}}])assert.deepEqual(runFinish(state).events,[]);
});
test('Infinite repeat uses native looping, supported finite counts and same buffered stream',()=>{
 assert.match(html,/function syncLoopQ\(\)\{qPlayer.loop=repeatModeQ==='loop'\}/);
 assert.match(html,/value="100">Play 100 times/);
 assert.match(html,/if\(sourceQ&&!fallback&&!qPlayer.error\)/);
 assert.match(html,/qPlayer.addEventListener\('ended',finishChapterQ\)/);
 assert.match(html,/download\.quranicaudio\.com\/quran\//);
});
test('Resume persists reciter, chapter, playback time and repeat round',()=>{
 assert.match(html,/voice:voiceQ\(\)\[0\],chapter,time:offsetQ,repeat:repeatModeQ,round:roundQ/);
 assert.match(html,/offsetQ=Number\.isFinite\(savedQ.time\)\?Math\.max\(0,savedQ.time\):0/);
 assert.match(html,/voiceMenu.value=savedQ.voice/);
});
test('Lockscreen controls and interruption recovery are present',()=>{
 assert.match(html,/setActionHandler\(action,fn\)/);
 assert.match(html,/play:\(\)=>startQ\(\),pause:stopQ,stop:stopQ,nexttrack:/);
 assert.match(html,/navigator.audioSession/);
 assert.match(html,/function returnAudioQ/);
 assert.match(html,/window.addEventListener\('pageshow',\(\)=>returnAudioQ\(\)\)/);
});
test('Ayah highlighting follows chapter audio timestamps without interrupting playback',()=>{
 assert.match(html,/rowsQ.findIndex\(t=>t.timestamp_from>offsetQ\*1000\)/);
 assert.match(html,/a\?\.classList.add\('playing-ayah'\)/);
 assert.match(html,/!document.hidden&&\$\('quran'\).classList.contains\('active'\)/);
});
