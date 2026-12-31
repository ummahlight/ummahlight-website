import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const js=fs.readFileSync('faith-tools.js','utf8'),css=fs.readFileSync('faith-tools.css','utf8'),build=fs.readFileSync('build.mjs','utf8'),sw=fs.readFileSync('sw.js','utf8'),enhance=fs.readFileSync('enhancements.js','utf8');
test('The translated Maqamat reader exposes both public-domain volumes without outbound navigation',()=>{
 for(const expected of ['Assemblies 1–26','Assemblies 27–50','Thomas Chenery, 1867','F. Steingass, 1898','assembliesalhar00alhgoog','assembliesalhar01alhgoog','Not a Hadith collection','https://archive.org/embed/'])assert.ok(js.includes(expected),expected);
 assert.match(js,/frameWrap.replaceChildren\(f\)/);
});
test('Five new tools are wired into the existing views, with browser-only local storage',()=>{
 for(const id of ['ulx-home','ulxMaqamat','ulxHifz','ulxRamadan','ulxJournal'])assert.ok(js.includes(id));
 assert.match(js,/const entries=\[/);assert.match(js,/storage.set\('pins',pins\)/);
 assert.match(js,/storage.set\('ramadan',data\)/);assert.match(js,/storage.set\('notes',notes\)/);
 assert.match(js,/ar\.alafasy/);assert.match(js,/First word hint/);assert.match(js,/Mark reviewed/);assert.match(js,/ummah:academy-start/);
 assert.doesNotMatch(js,/getUserMedia|speechRecognition/i);
 assert.match(css,/@media\(max-width:480px\)/);
});
test('The production build and PWA include both new assets and complete local Hadith datasets',()=>{
 for(const filename of ['faith-tools.js','faith-tools.css','nawawi40.json','qudsi40.json']){
  assert.ok(build.includes(filename),filename+' build');
  assert.ok(sw.includes(filename),filename+' precache');
 }
 assert.ok(enhance.includes("import('./faith-tools.js')"));
 assert.equal(JSON.parse(fs.readFileSync('data/nawawi40.json','utf8')).hadiths.length,42);
 assert.equal(JSON.parse(fs.readFileSync('data/qudsi40.json','utf8')).hadiths.length,40);
});
