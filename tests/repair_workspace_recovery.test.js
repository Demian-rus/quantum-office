import test from 'node:test';
import assert from 'node:assert/strict';
import {newWorkbook} from '../src/core/workbook.js';
import {loadWorkspace,saveWorkspace,STORE_KEY,PREVIOUS_KEY} from '../src/core/store.js';

test('QO-001: a failed save after fallback preserves the last readable generation byte for byte',()=>{
 const b=newWorkbook('Урок'),good=JSON.stringify({version:3,active:b.id,books:[b]});
 for(const broken of ['{',JSON.stringify({version:3,books:[{}]})]){
  const values=new Map([[STORE_KEY,broken],[PREVIOUS_KEY,good]]);
  let outOfSpace=true;
  const store={getItem:k=>values.get(k)??null,setItem:(k,v)=>{
   if(k===STORE_KEY&&outOfSpace)throw new Error('test quota');values.set(k,v);
  }};
  const recovered=loadWorkspace(store);assert.equal(recovered.books[0].name,'Урок');
  recovered.books[0].name='Урок — правка';
  assert.throws(()=>saveWorkspace(recovered,store),/quota/);
  assert.equal(values.get(PREVIOUS_KEY),good);
  assert.equal(loadWorkspace(store).books[0].name,'Урок');
  outOfSpace=false;saveWorkspace(recovered,store);
  assert.equal(loadWorkspace(store).books[0].name,'Урок — правка');assert.equal(values.get(PREVIOUS_KEY),good);
 }
});
