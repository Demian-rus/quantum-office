import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {qwGradeList,qwTags,qwClassChange,qwClassified} from '../src/core/work-classification.js';
import {qwProject,qwValidate} from '../src/core/work-model.js';

const pack=JSON.parse(readFileSync(new URL('../content/pilot-olympiad-001.qwbank',import.meta.url),'utf8'));
test('BANK-05 pilot has the six requested groups and round-trips through QWORK v1',()=>{
 const groups={};const ids=new Set();
 for(const {task,grade,subject,difficulty,bankNumber} of pack.items){
  const group=[subject,task.olympiad?grade:'school'].join(':');groups[group]=(groups[group]||0)+1;
  assert.ok(!bankNumber);assert.ok(!ids.has(task.id));ids.add(task.id);
  for(const field of ['title','prompt','answer','comment','criteria','subtopic','topic'])assert.ok(task[field]?.trim());
  assert.ok(difficulty);assert.ok(task.tags.length>=2);assert.equal(task.grade,grade);assert.equal(task.exam,'general');
  const work=qwValidate({...qwProject(),tasks:[task]});assert.deepEqual(qwValidate(JSON.parse(JSON.stringify(work))),work);
  assert.equal(work.tasks[0].grade,grade);assert.deepEqual(work.tasks[0].tags,task.tags);
 }
 assert.deepEqual(groups,{'physics:7,8':2,'physics:9,10,11':2,'physics:school':2,'math:5,6,7':2,'math:8,9,10,11':2,'math:school':2});
});
test('BANK-05 normalizes complete tag sets and grades, rejects overflow without mutation',()=>{
 assert.deepEqual(qwTags([' Тепловой   баланс ','тепловой БАЛАНС','']),['Тепловой баланс']);
 assert.deepEqual(qwGradeList(' 11, 8,8, 1'),['1','8','11']);assert.deepEqual(qwGradeList(''),[]);
 assert.deepEqual(qwGradeList('Лицей, 8'),['Лицей, 8']);
 const {task}=pack.items[0],full=Array.from({length:32},(_,i)=>'Тег '+i);
 assert.deepEqual(qwValidate({...qwProject(),tasks:[{...task,tags:full}]}).tasks[0].tags,full);
 for(const tags of [[...full,'Ещё'],['я'.repeat(65)],[17]])assert.throws(()=>qwValidate({...qwProject(),tasks:[{...task,tags}]}));
 const row={task:{...task,tags:full},grade:'8'};assert.throws(()=>qwClassChange(row,'add',['Новый']));
 assert.deepEqual(row.task.tags,full);assert.equal(qwClassChange(row,'grades',[]).grade,'');
 assert.equal(qwClassified(row,{grade:'8',olympiad:'yes',tags:['ТЕГ 2','ТЕГ 30']}),true);
 assert.equal(qwClassified(row,{grade:'8',olympiad:'no'}),false);
});
