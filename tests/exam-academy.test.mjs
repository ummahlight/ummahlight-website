import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html=fs.readFileSync('index.html','utf8');
const academy=fs.readFileSync('exam-academy.js','utf8');
const build=fs.readFileSync('build.mjs','utf8');
const sw=fs.readFileSync('sw.js','utf8');

test('exam practice is discoverable from the homepage and embedded in the learning page',()=>{
  assert.match(html,/\['📝','Exam Preparation','WAEC · NECO · JAMB · IELTS','learn'\]/);
  assert.match(html,/id="examAcademy"/);
  assert.match(html,/src="exam-academy\.js"/);
});

test('original practice covers WAEC, NECO, JAMB/UTME and IELTS with explanations',()=>{
  for(const exam of ['WAEC','NECO','JAMB/UTME','IELTS'])assert.ok(academy.includes(`exam:'${exam}'`),`Missing ${exam} questions`);
  assert.match(academy,/e:'[^']{12,}'/);
  assert.match(academy,/official past-paper questions/);
  assert.match(academy,/examPassage/);
});

test('NECO has ten original questions in each core subject and IELTS Reading has three passages',()=>{
  for(const subject of ['Mathematics','English Language','Biology','Chemistry','Physics','Geography']){
    const n=[...academy.matchAll(new RegExp(`\\{exam:'NECO',subject:'${subject}'`,'g'))].length;
    assert.equal(n,10,`Expected 10 NECO ${subject} practice questions`);
  }
  assert.equal([...academy.matchAll(/\{exam:'IELTS',subject:'Reading'/g)].length,18);
  assert.ok(academy.includes('const passageTrees='));
  assert.ok(academy.includes('const passageLearning='));
  assert.match(academy,/not official past-paper questions/);
});

test('practice supports subject filtering, scoring, answer feedback and a bounded timer',()=>{
  for(const feature of ['examSubject','examLength','examScore','examFeedback','setInterval','remaining<=0'])assert.ok(academy.includes(feature),`Missing ${feature}`);
});

test('Cloudflare build and offline shell include the exam practice script',()=>{
  assert.match(build,/exam-academy\.js/);
  assert.match(sw,/ummahlight-shell-v\d+/);
  assert.match(sw,/exam-academy\.js/);
  assert.match(sw,/exam-bank-expansion\.js/);
  assert.match(sw,/learning-tools\.js/);
});
