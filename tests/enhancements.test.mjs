import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync('index.html','utf8');
const script=fs.readFileSync('enhancements.js','utf8');
const sw=fs.readFileSync('sw.js','utf8');
test('Qur’an resume control saves and restores listening position',()=>{
  assert.match(html,/id="playSurah"/);
  assert.match(html,/ummah-continuous-v1/);
  assert.match(html,/time:offsetQ,repeat:repeatModeQ,round:roundQ/);
  assert.match(html,/offsetQ=Number\.isFinite\(savedQ.time\)/);
  assert.match(html,/returnAudioQ/);
});
test('Reciter labels are deduplicated by normalised name',()=>assert.match(html,/normalize\('NFKD'\)/));
test('Accessible Arabic reader is included',()=>{
  assert.match(html,/font-size:clamp\(36px,4vw,52px\)/);
  assert.match(html,/quran-reader/);
});
test('Qibla requests permission and uses Kaaba coordinates',()=>{
  assert.match(script,/getCurrentPosition/);
  assert.match(script,/21\.422487/);
  assert.match(script,/39\.826206/);
});
test('Offline shell refreshes scripts and does not cache third-party audio',()=>{
  assert.match(sw,/ummahlight-shell-v\d+/);
  assert.match(sw,/academy-expansion\.js/);
  assert.match(sw,/exam-academy\.js/);
  assert.match(sw,/origin!==self\.location\.origin/);
  assert.doesNotMatch(sw,/\.mp3/);
});
