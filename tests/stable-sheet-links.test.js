import test from 'node:test';
import assert from 'node:assert/strict';
import {simpleSheetFormulaLinks as refs} from '../src/core/sheet-formula-links.js';
test('Sheet links preserve appearance order, normalize absolute references and exclude constants',()=>{
  assert.deepEqual(refs('=(a4+$B$2)*A4/(-$c3+1.5e-2)'),['A4','B2','C3']);
  assert.deepEqual(refs('=CV100000 - A1'),['CV100000','A1']);
});
test('Sheet links ignore unsupported functions, external books, ranges, quotes, invalid addresses and expressions',()=>{
  for(const value of [null,'plain','123','=SUM(A1:B2)',"='Other'!A4", '=[other]Sheet!D2','=A1:B2','="A1"','=A1<A2','=A1*A2+','=A1 A2','=A1(3)','=LOG10(A1)','=CW1+A1','=CV100001+1','=A0+1','=((A1)', '=A1)','=1E4','=A1+'.repeat(1001)])assert.deepEqual(refs(value),[],String(value).slice(0,40));
});
test('Sheet links respect formula length, depth and token budgets',()=>{
  assert.deepEqual(refs('='+('('.repeat(81))+'A1'+')'.repeat(81)),[]);
  assert.deepEqual(refs('='+('A1+'.repeat(1000))+'B2'),[]);
  assert.deepEqual(refs('=A1'+' '.repeat(10000)),[]);
});