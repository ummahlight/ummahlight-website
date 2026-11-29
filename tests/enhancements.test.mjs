import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=fs.readFileSync(new URL('../enhancements.js',import.meta.url),'utf8');
const serviceWorker=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const build=fs.readFileSync(new URL('../build.mjs',import.meta.url),'utf8');

test('Qibla entry and compass calculation are present',()=>{
  assert.ok(html.includes('id="ummahQibla"'));
  assert.ok(script.includes('getCurrentPosition'));
  assert.ok(script.includes('21.422487'));
  assert.ok(script.includes('39.826206'));
});

test('Qur’an academy and learning resources remain accessible',()=>{
  assert.ok(html.includes('id="quranAcademy"'));
  assert.ok(html.includes('id="qOpenAcademy"'));
  assert.ok(html.includes('Official WAEC study resources'));
  assert.ok(script.includes('setInterval(draw,15000)'));
});

test('PWA shell refreshes its cache and includes generated assets',()=>{
  assert.ok(serviceWorker.includes('ummahlight-shell-v5'));
  assert.ok(serviceWorker.includes('enhancements.js'));
  assert.ok(serviceWorker.includes('academy-expansion.js'));
  assert.ok(serviceWorker.includes('icon-192.png'));
  assert.ok(serviceWorker.includes("cache:'no-cache'"));
  assert.ok(build.includes('academy-expansion.js'));
  assert.ok(build.includes('manifest.webmanifest'));
});
