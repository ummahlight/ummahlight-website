import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync('index.html','utf8');
const tools=fs.readFileSync('learning-tools.js','utf8');
const bank=fs.readFileSync('exam-bank-expansion.js','utf8');
const build=fs.readFileSync('build.mjs','utf8');
const sw=fs.readFileSync('sw.js','utf8');
test('homepage image slot now contains a usable Qur’an reflection card',()=>{
 assert.match(html,/id="quranWordCard"/);assert.match(html,/id="quranWordCopy"/);assert.match(tools,/Saheeh International/);assert.match(tools,/setTimeout/);
});
test('dictionary surfaces a searchable Arabic glossary and attributed in-page English definitions',()=>{
 for(const id of ['englishLookup','englishResults','islamicLookup','islamicResults'])assert.ok(html.includes(`id="${id}"`));
 assert.match(tools,/freedictionaryapi\.com\/api\/v1\/entries\/en/);assert.match(tools,/Wiktionary/);assert.match(tools,/const glossary=/);assert.match(tools,/const glossary=/);
});
test('exam expansion contains 500 explained mathematics practice items per Nigerian exam',()=>{
 const context={window:{}};vm.runInNewContext(bank,context);const items=context.window.UMMAH_EXAM_EXPANSIONS;
 assert.equal(items.filter(x=>x.exam==='WAEC').length,500);assert.equal(items.filter(x=>x.exam==='NECO').length,500);
 for(const item of items){assert.equal(item.o.length,4);assert.ok(item.a>=0&&item.a<4);assert.ok(item.e.length>10);assert.ok(item.q.length>15)}
});
test('build and offline precache include new learning assets',()=>{for(const file of ['exam-bank-expansion.js','learning-tools.js']){assert.ok(build.includes(file));assert.ok(sw.includes(file))}});
