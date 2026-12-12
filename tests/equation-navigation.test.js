import test from 'node:test';
import assert from 'node:assert/strict';
import {qwEquationBoundary as move,qwEquationVertical as vertical} from '../src/core/work-equation.js';

test('fraction boundaries include empty parent positions in both directions',()=>{
 const lengths=[0,2,1,0,1,3,0];
 for(let i=0;i<lengths.length-1;i++){
  assert.deepEqual(move(lengths,i,lengths[i],1),{index:i+1,offset:0});
  assert.deepEqual(move(lengths,i+1,0,-1),{index:i,offset:lengths[i]});
 }
 assert.equal(move(lengths,1,1,1),null);
 assert.equal(move(lengths,0,0,-1),null);
 assert.equal(move(lengths,6,0,1),null);
});
test('vertical movement follows visual order and falls through at outer edges',()=>{
 for(const [kind,order] of Object.entries({frac:[0,1],sup:[1,0],sub:[0,1],subsup:[2,0,1],root:[1,0],sum:[1,0],cases:[0,1,2]})){
  order.forEach((slot,i)=>{
   assert.equal(vertical(kind,slot,order.length,1),order[i+1]??-1);
   assert.equal(vertical(kind,slot,order.length,-1),order[i-1]??-1);
  });
 }
 assert.equal(vertical('vec',0,1,1),-1);
});
