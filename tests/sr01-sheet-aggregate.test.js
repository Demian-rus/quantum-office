import test from 'node:test';
import assert from 'node:assert/strict';
import {sheetAggregateLabel as label} from '../src/core/recalculation.js';
test('selection labels: exact short values in Russian, without a change of magnitude or binary tails',()=>{
 for(const [x,text] of [[2.025,'2,025'],[2.125,'2,125'],[13/4,'3,25'],[8.1,'8,1'],[-2.125,'-2,125'],[-0,'0'],[0.1+0.2,'0,3']])assert.deepEqual(label(x),{short:text,full:text,approx:false});
});
test('selection labels: round only the compact view; keep all available result digits in detail',()=>{
 for(const n of [1/7,0.1428571429,1.2345678901234567,-1/7,Number.MAX_SAFE_INTEGER,Number.MAX_VALUE]){
  const x=label(n);assert.equal(x.approx,true);assert.match(x.short,/^≈ /);
  assert.equal(Number(x.full.replace(/\s/g,'').replace(',','.')),n);
 }
 const typed=label(0.30000000000000004,false);assert.equal(typed.full,'0,30000000000000004');
 assert.deepEqual(label(Infinity),{short:'вне диапазона',full:'вне диапазона',approx:false});
});
test('selection labels: scientific notation that changes no digits is not an approximation',()=>{
 for(const n of [1e-9,1e15,1e-30,-1e-9,1e90,Number.MIN_VALUE]){
  const x=label(n);assert.equal(x.approx,false);assert.equal(Number(x.short.replace(/\s/g,'').replace(',','.')),n);
 }
});
