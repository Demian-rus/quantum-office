import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/core/ink/paper.js';
import '../src/core/ink/ink.js';
const P=QuantumInkPaper,base={width:297,height:210,studio:true};
const legacy={id:'a',grid:true,strokes:[]};
const region={id:'r',x:10,y:15,width:130,height:110,style:P.preset('millimetre')};
const desc={...P.sheet(legacy,base),format:'A3',regions:[region]};
const page=P.apply(legacy,desc);
const model={version:3,printPaper:false,newSheet:{...desc,regions:[]},pages:[page]};
test('Studio sheets round trip in mm and cannot enter bank Ink',()=>{
 assert.deepEqual(QuantumInk.validateModel(JSON.parse(JSON.stringify(model)),base),model);
 assert.throws(()=>QuantumInk.validateModel(model));
 assert.throws(()=>QuantumInk.validateModel({version:3,pages:[page]}));
 assert.equal(P.sheet(legacy,base).format,'A4');
 assert.deepEqual(P.size(legacy,base),base);
 assert.equal(P.size(page,base).width,420);
 for(const kind of P.kinds){
  const sheet={...desc,style:P.preset(kind)};
  const svg=P.markup(P.validate(sheet));
  assert.ok(svg.length<6000);
  assert.match(svg,/patternUnits="userSpaceOnUse"/);
  assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
 }
});
test('Reject damaged sheets, regions and style injection before rendering',()=>{
 const bad=sheet=>assert.throws(()=>QuantumInk.validateModel({...model,pages:[{...page,sheet}]},base));
 for(const patch of [{version:2},{format:'A0'},{orientation:'wide'},{regions:[region,region]}])bad({...desc,...patch});
 for(const patch of [{x:-1},{width:411},{height:Infinity},{id:'bad id'},{style:null}])bad({...desc,regions:[{...region,...patch}]});
 for(const patch of [{step:0},{kind:'other'},{alpha:2},{ink:'url(#x)'},{weight:NaN}])bad({...desc,style:{...desc.style,...patch}});
 for(const patch of [{printPaper:'false'},{newSheet:desc},{version:2}])assert.throws(()=>QuantumInk.validateModel({...model,...patch},base));
});
