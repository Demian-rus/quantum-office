import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {qs3Node as N,qs2NewNode,qs3Refs,qs3DragPoint,qs3Metrics,qs3MetricText} from '../src/core/scientific-geometry.js';
import {qwValidateDiagram as V} from '../src/core/work-model.js';
import {qwDiagramSVG} from '../src/core/work-content.js';
import {qwHitDiagram} from '../src/core/work-geometry.js';
const p=(id,x,y)=>N('freePoint',id,[],{x,y}),eq=(x,y)=>assert.ok(Math.abs(x-y)<1e-7*Math.max(1,Math.abs(y)),x+' != '+y),near=(p,x,y)=>{eq(p.x,x);eq(p.y,y);};
const keyed=ar=>Object.fromEntries(ar.map(o=>[o.id,o])),round=m=>V(JSON.parse(JSON.stringify(m))),s={unit:'см',pxPerUnit:20};
const category=new URL('../demos/scientific03/geometry/',import.meta.url);
test('native six examples: valid, deterministic against file roundtrip and reverse order; actual SVG after moving an input',async()=>{
 const names=(await fs.readdir(category)).filter(n=>n.endsWith('.qmaterial')).sort();assert.equal(names.length,6);
 for(const name of names){const m=JSON.parse(await fs.readFile(new URL(name,category),'utf8')),raw=m.blocks[0].items.find(o=>o.kind==='diagram').model;
  const got=V(raw),first=got.find(o=>o.kind==='point'&&!o.construction),moved=got.map(o=>o===first?qs3DragPoint(o,{x:o.x+9,y:o.y-5},got):o);
  assert.deepEqual(round(got),got,name);assert.deepEqual(V([...raw].reverse()).reverse(),got,name);assert.ok(got.every(o=>o.geometryValid!==false),name);
  assert.notEqual(qwDiagramSVG(got),qwDiagramSVG(V(moved)),name);assert.doesNotMatch(qwDiagramSVG(V(moved)),/NaN|Infinity/,name);
 }
});
test('inscribed triangle, multiple dependency levels, scale, fixed point, angle wraps, drag and centre/radius edits',()=>{
 const O=p('O',200,150),circ=N('circleRadius','c',['O'],{radius:70}),pt=(id,t)=>N('onCircle',id,['c'],{t});
 const tri=N('triangle3','tri',['A','B','C']),angle=N('angle3','angle',['A','B','C']),raw=[tri,angle,pt('A',0),pt('B',1.76),pt('C',Math.PI),circ,O,qs2NewNode('incircle','tri','inc')];
 for(const r of [9,104,75]){circ.construction.radius=r;let m=V(raw);const a=keyed(m);eq(qs3Metrics(a.angle,s).angle,90);
  const dragged=qs3DragPoint(a.B,{x:92,y:201},m);m=V(m.map(o=>o.id==='B'?dragged:o));const b=keyed(m);eq(Math.hypot(b.B.x-O.x,b.B.y-O.y),r);
  const shifted=keyed(V(m.map(o=>o.id==='O'?qs3DragPoint(o,{x:O.x+12,y:O.y-8},m):o)));
  near(shifted.B,b.B.x+12,b.B.y-8);eq(shifted.inc.x,b.inc.x+12);eq(shifted.inc.y2,b.inc.y2-8);eq(qs3Metrics(shifted.angle,s).angle,90);
  const fixed=V([{...O,fixed:true}])[0];assert.equal(qs3DragPoint(fixed,{x:5,y:5},m),fixed);
 }
});
test('projected drags: segment clips before/after, ray clips behind, line remains unbounded; rotation respected',()=>{
 const pt=N('onLine','P',['l'],{t:.5}),testAt=(kind,xy,px,py,rotation=0)=>{const a={id:'l',kind,x:80,y:50,x2:140,y2:50,rotation,label:''};const v=V([a,pt]);near(V([a,qs3DragPoint(v[1],xy,v)])[1],px,py);};
 testAt('line',{x:5,y:55},80,50);testAt('line',{x:199,y:55},140,50);testAt('ray',{x:199,y:55},199,50);testAt('ray',{x:45,y:10},80,50);testAt('infiniteLine',{x:45,y:10},45,50);testAt('line',{x:0,y:48},110,48,90);
});
test('circle from three points, secant, tangent, parallel/perp and intersections follow sources',()=>{
 const a=p('A',120,100),b=p('B',200,100),c=p('C',160,140);const v=keyed(V([a,b,c,N('circle3','k',['A','B','C']),N('segment2','ab',['A','B']),N('parallelThrough','g',['ab','C']),N('perpendicularThrough','n',['ab','C']),N('intersection','X',['ab','n']),N('tangentAt','tg',['k','C'])]));
 near(v.k,120,60);near(v.X,160,100);eq(v.tg.y2,v.tg.y);eq(v.g.y,v.g.y2);eq(v.n.x,v.n.x2);
 const collapsed=V([a,b,{...c,y:100,y2:100},N('circle3','k',['A','B','C']),N('onCircle','P',['k'],{t:0})]);assert.ok(collapsed.slice(3).every(o=>o.geometryValid===false));assert.doesNotMatch(qwDiagramSVG(collapsed),/NaN|Infinity/);assert.notEqual(round(collapsed)[3].geometryValid,true);
 const recovered=V(collapsed.map(o=>o.id==='C'?c:o));assert.ok(recovered.every(o=>o.geometryValid!==false));assert.throws(()=>V([N('onCircle','P',['k'],{t:0}),N('circleRadius','k',['P'],{radius:35})]),/Циклическая/);
 assert.throws(()=>V([N('onCircle','P',['gone'])]),/Не найдена/);assert.throws(()=>V([a,N('onCircle','P',['A'])]),/окружность/);
});
test('arc, sector, polygon and genuine native measurements use model geometry',()=>{
 const pts=[p('O',160,130),p('A',200,130),p('B',160,90),p('C',160,170)];const v=keyed(V([...pts,N('arc3','arc',['O','A','B']),{...N('sector3','sector',['O','A','B']),measurement:s},N('polygonN','poly',['O','B','A','C'])]));
 eq(qs3Metrics(v.sector,s).area,Math.PI);eq(qs3Metrics(v.sector,s).perimeter,4+Math.PI);eq(qs3Metrics(v.arc,s).length,Math.PI);eq(qs3Metrics(v.poly,s).area,4);
 const rel=keyed(V([...pts.map(o=>o.id==='B'?p('B',160,30):o),N('sector3','s',['O','A','B'])]));eq(qs3Metrics(rel.s,s).area,Math.PI);
 const crossed=V([p('a',20,30),p('b',190,170),p('c',40,160),p('d',134,40),N('polygonN','bad',['a','b','c','d'])]);assert.equal(crossed.at(-1).geometryValid,false);
 eq(qs3Metrics({kind:'rect',x:10,y:15,x2:110,y2:75},s).area,15);
 assert.match(qs3MetricText(v.sector),/см²/);assert.match(qwDiagramSVG(Object.values(v)),/L160 130 Z/);
 assert.equal(qwHitDiagram([...pts,v.sector],{x:180,y:130}),4);assert.deepEqual(qs3Refs(v.poly.construction),['O','B','A','C']);
 assert.throws(()=>V([{...v.sector,measurement:{unit:'см',pxPerUnit:0}},...pts]),/масштаб/);
});
test('central/axial symmetry, homothety, rotation and similarity are independent dynamic objects',()=>{
 const builder=(a,b)=>{const pts=[p('A',a,b),p('O',200,145),p('M',200,210),N('line2','axis',['O','M'])];return keyed(V([...pts,N('rotatePoint','R',['A','O'],{angle:90}),N('homothetyPoint','H',['A','O'],{factor:-2}),N('similarPoint','S',['A','O'],{angle:90,factor:2}),N('mirrorPoint','I',['A','axis']),N('centralMirror','J',['A','O'])]));};
 for(const [x,y] of [[230,156],[205,85],[165,208]]){const o=builder(x,y);near(o.R,200+(y-145),145-(x-200));near(o.H,200-2*(x-200),145-2*(y-145));near(o.S,200+2*(y-145),145-2*(x-200));near(o.I,400-x,y);near(o.J,400-x,290-y);}
});
