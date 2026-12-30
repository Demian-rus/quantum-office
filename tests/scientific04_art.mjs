import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {createHash} from 'node:crypto';
import {qwValidateGraph,qwValidateDiagram,qwResolveDiagram} from '../src/core/work-model.js';
import {qwGraphSVG,qwDiagramSVG} from '../src/core/work-content.js';
import {QS4_ART,qs4ArtGet,qs4ArtSet,qs4ArtCommit,qs4ArtPaint,qs4ArtGuard} from '../src/core/scientific-art.js';
const get=f=>JSON.parse(read(f,'utf8')).blocks.flatMap(b=>b.items).find(i=>i.kind==='diagram'||i.kind==='graph').model;
const names=Object.keys(QS4_ART),graph=get('demos/scientific03/graph/03-tangent-normal.qmaterial'),diagram=get('demos/scientific04/art/01-visual-atlas.qmaterial'),section=get('demos/scientific03/stereo/20-plane-section.qmaterial');
const sha=s=>createHash('sha256').update(s).digest('hex');
let checks=0;function test(f){f();checks++;}
for(const [raw,validate,render] of [[graph,qwValidateGraph,qwGraphSVG],[diagram,qwValidateDiagram,qwDiagramSVG],[section,qwValidateDiagram,qwDiagramSVG]]){
 const initial=validate(qs4ArtSet(structuredClone(raw),'')),legacy=render(initial),seen=new Set();
 test(()=>assert.ok(!legacy.includes('data-qx-art-paper')));
 for(const id of names){const model=qs4ArtSet(structuredClone(initial),id),snapshot=JSON.stringify(model),validated=validate(JSON.parse(snapshot)),svg=render(validated);
  test(()=>assert.equal(qs4ArtGet(validated),id));test(()=>assert.equal(JSON.stringify(model),snapshot));test(()=>assert.deepEqual(qs4ArtSet(structuredClone(validated),''),initial));
  test(()=>assert.ok(svg.includes('data-qx-scientific-style="'+id+'"')));test(()=>assert.ok(svg.includes('fill="'+QS4_ART[id].paper+'"')));test(()=>assert.ok(!/NaN|undefined|<script/.test(svg)));
  test(()=>assert.ok(!seen.has(sha(svg))));seen.add(sha(svg));test(()=>assert.equal(render(qs4ArtSet(structuredClone(validated),'')),legacy));
  if(Array.isArray(validated))test(()=>assert.deepEqual(qs4ArtSet(qwResolveDiagram(validated),''),qwResolveDiagram(initial)));
 }
}
const legacyMinimal=structuredClone(graph);delete legacyMinimal.study.zeros;const old=JSON.stringify(legacyMinimal),styled=qs4ArtSet(qwValidateGraph(legacyMinimal),'editorial'),only=qs4ArtCommit(legacyMinimal,styled,qwValidateGraph);test(()=>assert.equal(JSON.stringify(qs4ArtSet(structuredClone(only),'')),old));test(()=>assert.equal(qs4ArtGet(only),'editorial'));const changed=qs4ArtSet(qwValidateGraph({...legacyMinimal,xmax:7}),'editorial');test(()=>assert.equal(qs4ArtCommit(legacyMinimal,changed,qwValidateGraph).xmax,7));
const explicit=structuredClone(graph);explicit.study.functions[0].color='#175f8d';explicit.lineStyle={stroke:'#ffffff',width:1.75};const e=qwGraphSVG(qwValidateGraph(qs4ArtSet(explicit,'blackboard')));test(()=>assert.ok(e.includes('stroke="#175f8d"')));
const prim={kind:'line',x:10,y:15,x2:400,y2:210,label:'Формула',style:{stroke:'#000000',width:2.5,text:'#122e2b'}};
const svg=qwDiagramSVG(qs4ArtSet([prim],'blackboard'));test(()=>assert.ok(svg.includes('stroke="#000000"')));test(()=>assert.ok(svg.includes('stroke-width="2.5"')));test(()=>assert.ok(svg.includes('fill="#122e2b"')));test(()=>assert.ok(svg.includes('pointer-events="none" aria-hidden="true"')));test(()=>assert.throws(()=>qwValidateDiagram([{...prim,scienceArt:'url(http://example.invalid)'}])));test(()=>assert.throws(()=>qwValidateGraph({...graph,scienceArt:'constructor'})));test(()=>assert.equal(qs4ArtPaint('<path stroke="#aabbcc" stroke-width="1.5"/>',QS4_ART.presentation,'figure',{stroke:'#aabbcc',width:1.5}),'<path stroke="#aabbcc" stroke-width="1.5"/>'));
console.log('Scientific art: '+checks+' assertions passed, 3 native model types × 5 styles; exact reversible legacy SVG; explicit colours preserved.');
