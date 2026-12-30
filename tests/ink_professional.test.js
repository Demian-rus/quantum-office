import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/core/ink/board-geometry.js';
import '../src/core/ink/appearance.js';
import '../src/core/ink/shapes.js';
import '../src/core/ink/ink.js';
const art=QuantumInkAppearance;
function restore(s,version=3){
 return QuantumInk.restoreModel(JSON.stringify({version,pages:[{id:'p',grid:true,strokes:[s]}]})).pages[0].strokes[0];
}
for(const tool of art.tools)test('Ink pressure and replay '+tool,()=>{
 const g=new QuantumInk.Gesture(tool,'#124567',3,4,{x:10,y:15,pressure:.1});
 for(let i=1;i<=40;i++)g.move({x:10+i,y:15+i/2,pressure:i/40});
 const s=g.finish();assert.deepEqual(restore(s),s);assert.equal(s.pressure.at(-1),1);
 assert.throws(()=>restore(s,2));assert.throws(()=>restore({...s,pressure:[2]}));
 assert.throws(()=>restore({...s,profile:'unknown'}));
 const draw=s=>QuantumInk.publishStroke(s).replace(/qiPaint\d+/g,'paint');
 assert.equal(draw(s),draw(restore(s)));
 if(tool==='brush')assert.notEqual(draw(s),draw({...s,pressure:s.pressure.map(()=>.8)}));
 if(tool==='nib')assert.notEqual(draw(s),draw({...s,angle:120}));
});
for(const shape of art.kinds)test('Ink vector styles '+shape,()=>{
 for(const paint of art.fills){
  const s=art.art({id:'s',shape,points:[[15,20],[60,75]],widthMm:.5,paint,color:'#123456',fill:art.closed(shape)?'#00ffff':null});
  assert.deepEqual(restore(s),s);assert.throws(()=>restore(s,2));
  assert.throws(()=>restore({...s,second:'url(#bad)'}));
  assert.throws(()=>restore({...s,spacing:0}));assert.throws(()=>restore({...s,points:[]}));
  const svg=QuantumInk.publishStroke(s);assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
  if(s.fill&&paint!=='solid')assert.match(svg,/<defs>/);
 }
});

for(const tool of ['brush','nib'])test(tool+' v2 handles pressure spikes, reversals and taps, keeps v1 distinct',()=>{
 const g=new QuantumInk.Gesture(tool,'#334455',3,4,{x:10,y:15,pressure:.1});
 for(const p of [[10,15],[11,15],[13,16],[11,15],[11,15],[10,15]])g.move({x:p[0],y:p[1],pressure:p[0]===11?1:.05});
 const s=g.finish(),old={...s,profile:tool+'-v1'};
 assert.equal(s.profile,tool+'-v2');
 const path=QuantumInk.strokeSVG(s);
 assert.match(path,/fill-rule="nonzero"/);assert.doesNotMatch(path,/NaN|Infinity|undefined/);
 assert.equal(QuantumInk.publishStroke(restore(s)),path);
 assert.notEqual(QuantumInk.publishStroke(restore(old)),path);
 assert.throws(()=>restore({...s,profile:tool+'-v3'}));
 const tap={...s,points:[[3,5]],pressure:[.8]};
 assert.match(QuantumInk.strokeSVG(tap),/A/);
});
