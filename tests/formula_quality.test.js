import test from 'node:test';
import assert from 'node:assert/strict';
import {qwEquationCatalogue} from '../src/core/work-equation.js';
import {qwEquationVector,qwCheckEquation,qwMathML} from '../src/core/work-content.js';
import {inkStageVector,inkVerifyResource} from '../src/core/ink/image-resources.js';

const model=source=>({version:1,color:'#156a54',source});
test('Every completed school template traverses MathML and the vector renderer',()=>{
 const groups=qwEquationCatalogue();
 assert.equal(Object.keys(groups).length,7);
 for(const [label,,template] of Object.values(groups).flat()){
  const source=template.replaceAll('□','x');
  assert.match(qwMathML(qwCheckEquation(source)),/^<m/,label);
  const {box,markup}=qwEquationVector(model(source));
  assert.ok(box[2]>0&&box[3]>0,label);
  assert.doesNotMatch(markup,/NaN|undefined|<image|foreignObject|data-qw-math-rule /,label);
  if(template.includes('□'))assert.throws(()=>qwCheckEquation(template),/Заполните/,label);
 }
});
test('Preserve school and legacy names and both unit conventions',()=>{
 for(const name of ['sin','cos','tg','ctg','tan','cot','arctg','arcctg','arcsin','arccos']){
  const source='\\'+name+' x';
  assert.ok(qwMathML(qwCheckEquation(source)).includes('<mtext>'+name+'</mtext>'));
  assert.equal(qwEquationVector(model(source)).normalized.source,source);
 }
 for(const source of ['\\mathrm{м/с^{2}}','\\mathrm{m/s^{2}}','\\mathrm{Дж/(кг·°C)}']){
  assert.doesNotMatch(qwMathML(qwCheckEquation(source)),/<mi>/);
 }
});
test('Reject unresolved fields, invalid notation and invalid Ink models',()=>{
 assert.equal(qwCheckEquation('(x+1)^2+[2;4)').list[0].a.t,'fence');
 for(const v of ['x+','(a+b','x)','\\frac{x}{}','{}_{2}','\\sqrt[]{}','\\left(x','\\unknown{y}','x^','\\begin{bad}x\\end{bad}','\\begin{cases}a\\end{cases}','x'.repeat(601)]){
  assert.throws(()=>qwCheckEquation(v),undefined,v);
 }
 for(const override of [{version:2},{color:'red'},{source:'□'}])assert.throws(()=>qwEquationVector({...model('x'),...override}));
});
test('Ink equation is a reproducible immutable resource, including after JSON transport',async()=>{
 const source=String.raw`\begin{cases}\vec{a}_x=\frac{a}{b}\\y=\sqrt[3]{\frac{c}{d}}\end{cases}`;
 const entry=await inkStageVector('equation',model(source));
 assert.deepEqual(entry,await inkStageVector('equation',model(source)));
 assert.equal(JSON.parse(entry.data).model.source,source);
 await inkVerifyResource(JSON.parse(JSON.stringify(entry)));
 assert.ok(qwEquationVector(model(source)).markup.includes('<path'));
 await assert.rejects(inkVerifyResource({...entry,data:entry.data.replace('156a54','156a55')}));
});
