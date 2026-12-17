import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/core/ink/board-geometry.js';
import '../src/core/ink/paper.js';
import '../src/core/ink/ink.js';
import '../src/core/ink/appearance.js';
import '../src/core/ink/shapes.js';
const P=QuantumInkPaper,base={studio:true,width:210,height:297};
const sheet={version:1,format:'A3',orientation:'landscape',style:P.preset('dots'),regions:[{id:'one',x:10,y:15,width:175,height:95,style:P.preset('millimetre')}]};
const page={id:'a',grid:false,strokes:[{id:'b',tool:'shape',shape:'line',points:[[15,20],[410,240]],color:'#224466',widthMm:.6,fill:null}]};
test('physical Studio paper is isolated from bank model and legacy defaults',()=>{
 const model={version:3,pages:[P.apply(page,sheet),{id:'p',grid:true,strokes:[]}]};
 assert.deepEqual(QuantumInk.validateModel(JSON.parse(JSON.stringify(model)),base),model);
 assert.throws(()=>QuantumInk.validateModel(model));
 assert.deepEqual(P.dimensions(sheet),{width:420,height:297});
 assert.equal(P.sheet(model.pages[1],base).style.step,5);
 for(const mutate of [s=>s.version=2,s=>s.format='A5',s=>s.style.step=0,s=>s.style.alpha=2,s=>s.regions[0].x=340,s=>s.regions[0].style.ink='url(#bad)',s=>s.regions.push(s.regions[0])]){
  const copy=structuredClone(model);mutate(copy.pages[0].sheet);
  assert.throws(()=>QuantumInk.validateModel(copy,base));
 }
});
test('one vector tile per ruled area independent of paper size',()=>{
 for(const kind of P.kinds){
  const paper={...sheet,style:P.preset(kind)};
  const markup=P.markup(P.validate(paper));
  assert.ok(markup.length<5000);
  assert.equal((markup.match(/<pattern /g)||[]).length,['color','blank'].includes(kind)?1:2);
 }
 const book=new QuantumInk.Notebook(base),old=book.model;
 book.commit({...old,newSheet:{...sheet,regions:[]},printPaper:false,pages:[P.apply(page,sheet)]});
 const next=book.serialize();book.undo();assert.equal(book.model,old);book.redo();assert.equal(book.serialize(),next);
});
