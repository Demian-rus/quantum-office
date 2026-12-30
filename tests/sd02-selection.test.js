import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({});
vm.runInContext(readFileSync(new URL('../src/core/material-selection.js',import.meta.url),'utf8')+'\nglobalThis.merge=sd02MergeGroups;',context);
const merge=(groups,pieces)=>JSON.parse(JSON.stringify(context.merge(groups,pieces)));
const p=(id,start,end,witness='w')=>({id,start,end,witness,title:false});
test('SD02 overlap and exact repetition are idempotent and do not mutate inputs',()=>{
 const groups=[[p('a',2,5)],[p('a',9,12)]],before=JSON.stringify(groups);
 const first=merge(groups,[p('a',3,10)]);
 assert.deepEqual(first,[[p('a',2,12)]]);
 assert.equal(JSON.stringify(groups),before);
 assert.deepEqual(merge(first,[p('a',2,12)]),first);
});
test('SD02 independent same-object fragments and equal words in other objects stay separate',()=>{
 const a=[[p('a',0,3)],[p('a',3,6)],[p('b',0,3)]];
 const b=merge(a,[p('a',9,12)]);
 assert.equal(b.length,4);assert.deepEqual(b.slice(0,3),a);
});
test('SD02 a cross-object gesture merges all overlap-connected fragments once',()=>{
 const base=[[p('a',0,20),p('b',0,5)],[p('c',5,9)]];
 const actual=merge(base,[p('b',4,8),p('c',8,12)]);
 assert.deepEqual(actual,[[p('a',0,20),p('b',0,8),p('c',5,12)]]);
});
test('SD02 stale content witnesses cannot be silently merged',()=>{
 const actual=merge([[p('a',3,6,'old')]], [p('a',4,8,'new')]);
 assert.equal(actual.length,2);
});
