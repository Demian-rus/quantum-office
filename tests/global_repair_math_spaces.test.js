import test from 'node:test';import assert from 'node:assert/strict';
import {qwMathML,qwCheckEquation,qwEquationVector} from '../src/core/work-content.js';
test('QO-020: ignored ordinary math space cannot become a script base; explicit spacing remains',()=>{
 const xml=s=>qwMathML(qwCheckEquation(s),false,false,1,true);
 for(const [a,b] of [['x^2','x ^2'],['a_1','a  _1'],[String.raw`\sum_{i=1}^{n} x_i`,String.raw`\sum _{i=1} ^{n} x_i`]]){
  assert.equal(xml(a),xml(b));
  const box=s=>qwEquationVector({version:3,source:s,color:'#17395d'}).box;
  assert.deepEqual(box(a),box(b));
 }
 assert.notEqual(xml(String.raw`\mathrm{м с}`),xml(String.raw`\mathrm{мс}`));
 assert.notEqual(xml(String.raw`a\,b`),xml('ab'));
});
import fs from 'node:fs';import {inkStageVector,inkVerifyResource} from '../src/core/ink/image-resources.js';
test('QO-020: escaped space stays explicit and old whitespace witnesses reopen',async()=>{
 const entries=JSON.parse(fs.readFileSync(new URL('./fixtures/global-repair-legacy-ink-math.json',import.meta.url))); const old=entries.find(x=>JSON.parse(x.data).model.source.includes('sum '));
 assert.equal((await inkVerifyResource(structuredClone(old))).ref.key,old.ref.key);const model=JSON.parse(old.data).model,next=await inkStageVector('equation',model);
 assert.notEqual(next.ref.key,old.ref.key);assert.equal(JSON.parse(next.data).model.layoutVersion,2);await inkVerifyResource(structuredClone(next));assert.equal((await inkStageVector('equation',model,true)).ref.key,old.ref.key);
 const explicit=qwCheckEquation(String.raw`x\ ^2`).list;assert.equal(explicit[0].v,'x');assert.equal(explicit[1].a.v,' ');assert.throws(()=>qwCheckEquation(' ^2'),/Заполните/);
});
