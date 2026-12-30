import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../src/core/'+f,import.meta.url),'utf8');
test('WF01: matching manuscript titles/times and short-ID collisions retain distinct readable recovery labels',()=>{
 const source=read('material-studio.js');
 const label=vm.runInNewContext('('+source.match(/function wfRecoveryIdentity[\s\S]+?\n\}/)[0]+')');
 const versions=[{id:'beef1-12345678'},{id:'beef2-12345678'}];
 const ids=versions.map(row=>label(row,versions));assert.notEqual(ids[0],ids[1]);assert.ok(versions.every((row,i)=>row.id.endsWith(ids[i])));
});
test('WF01: QBANK unreadable, malformed or partially invalid is not exported as an empty successful backup',()=>{
 const source=read('diagnostic-question-bank.js');const exporter=source.match(/function qdBankExport\(\)[\s\S]+?\n\}/)[0];
 for(const raw of ['{','{}','[null]',JSON.stringify(Array(501).fill({x:1})),undefined]){
  const errors=[],saved=[],fn=vm.runInNewContext('('+exporter+')',{localStorage:{getItem(){if(raw===undefined)throw Error('refused');return raw;}},QD_BANK_KEY:'synthetic',QD_BANK_LIMIT:500,qdBankSafe:i=>i,download:(...args)=>saved.push(args),status:(msg,error)=>errors.push([msg,error])});
  assert.equal(fn(),false);assert.equal(saved.length,0);assert.equal(errors.length,1);assert.equal(errors[0][1],true);assert.match(errors[0][0],/не создан/);
 }
});
test('WF01: truly empty and nonempty readable personal-question banks still produce the portable QBANK format',()=>{
 const exporter=read('diagnostic-question-bank.js').match(/function qdBankExport\(\)[\s\S]+?\n\}/)[0];
 for(const raw of [null,'[{"id":"test"}]']){let saved;const fn=vm.runInNewContext('('+exporter+')',{localStorage:{getItem:()=>raw},QD_BANK_KEY:'synthetic',QD_BANK_LIMIT:500,qdBankSafe:i=>i,download:(name,text)=>{saved=[name,JSON.parse(text)];},status:()=>assert.fail()});fn();assert.match(saved[0],/\.qbank$/);assert.equal(saved[1].format,'quantum-question-bank');assert.deepEqual(saved[1].questions,JSON.parse(raw||'[]'));}
});