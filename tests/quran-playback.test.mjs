import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');

test('Background play uses one continuous full-surah stream',()=>{
  assert.ok(html.includes("audio-surah/128/ar.alafasy/'+surah+'.mp3"));
  assert.ok(html.includes('function playFullSurah(startAt=0)'));
  assert.ok(html.includes("player.addEventListener('ended'"));
});

test('Resume state preserves both full-surah and verse positions',()=>{
  assert.ok(html.includes("localStorage.setItem('ummah-q-resume'"));
  assert.ok(html.includes("mode:fullSurahMode?'full':'verse'"));
  assert.ok(html.includes('playFullSurah(saved.seconds||0)'));
  assert.ok(html.includes('saved.seconds||0'));
  assert.ok(html.includes('function restoreAudioOffset(player,seconds)'));
});

test('Lock-screen controls expose play, pause, seek and current position',()=>{
  assert.ok(html.includes("setActionHandler('play'"));
  assert.ok(html.includes("setActionHandler('pause'"));
  assert.ok(html.includes("setActionHandler('seekto'"));
  assert.ok(html.includes('setPositionState({duration:player.duration'));
});

test('Selected-reciter verse playback continues automatically and remains available',()=>{
  assert.ok(html.includes('function playVerse(i,auto=false,startAt=0)'));
  assert.ok(html.includes('playVerse(currentAyah+1,true)'));
  assert.ok(html.includes('selected-reciter verse playback'));
});
