import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const contains = (pattern) => assert.ok(
  typeof pattern === 'string' ? html.includes(pattern) : pattern.test(html),
  `Expected the production page to contain ${String(pattern)}`
);

test('Qur’an playback uses a single full-surah stream for background listening', () => {
  contains("audio-surah/128/ar.alafasy/'+surah+'.mp3");
  contains('Play Full Surah (Background Audio)');
});

test('Qur’an listening position is saved and restored only when valid', () => {
  contains('ummahlight-quran-resume-v1');
  contains(/savedAt>Date\.now\(\)\+60000/);
  contains(/30\*86400000/);
  contains('restoreAudioOffset(player,startAt)');
  contains('Resume Recitation');
  contains('pagehide');
});

test('lock-screen playback exposes media metadata and seek controls', () => {
  contains("new MediaMetadata({title:'Complete Surah");
  contains("setActionHandler('play'");
  contains("setActionHandler('pause'");
  contains("setActionHandler('seekto'");
  contains(/setPositionState\(\{duration:player\.duration/);
});

test('automatic ayah progression remains wired after audio ends', () => {
  contains("player.addEventListener('ended'");
  contains('if(continuous&&currentAyah+1<ayahAudio.length){playVerse(currentAyah+1,true)}');
});
