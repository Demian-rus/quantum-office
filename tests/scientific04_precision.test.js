import test from 'node:test';import A from 'node:assert/strict';import fs from 'node:fs/promises';
import {qs3Node,qs3Metrics,qs4DragCircle,qs4GroupRoots,qs4ScaleOf,qs4Similarity} from '../src/core/scientific-geometry.js';
import {qwValidateDiagram as V,qwEqualAxisRange,qwPlotXY} from '../src/core/work-model.js';import {qwDiagramSVG as svg} from '../src/core/work-content.js';
const eq=(a,b)=>A.ok(Math.abs(a-b)<1e-8,a+' != '+b),p=(id,x,y)=>qs3Node('freePoint',id,[],{x,y});
test('equal physical graph axes: preserve every previous bound, preserve origin at edge; exact Euclidean circle when a=b',()=>{
 for(const z of [[-4,4,-4,4],[0,20,0,1],[-20,0,-1,0],[-400,30,-20,700],[-1,1,-1,1]]){const g={xmin:z[0],xmax:z[1],ymin:z[2],ymax:z[3]},f=qwEqualAxisRange(g);A.ok(f.xmin<=g.xmin&&f.xmax>=g.xmax&&f.ymin<=g.ymin&&f.ymax>=g.ymax);const a=qwPlotXY(f,{x:1,y:0}),b=qwPlotXY(f,{x:0,y:1}),o=qwPlotXY(f,{x:0,y:0});eq(a.x-o.x,o.y-b.y);A.deepEqual(qwEqualAxisRange(f),f);}
});
test('all four directions, near-boundary and arbitrary drag: new Euclidean circle is square; old ellipse still has its original semiaxes',()=>{
 for(const sx of [-1,1])for(const sy of [-1,1])for(const [x,y] of [[255,150],[10,310],[500,8],[50,290]]){const r=qs4DragCircle({x,y},{x:x+sx*126,y:y+sy*42});eq(Math.abs(r.x2-x),Math.abs(r.y2-y));A.ok(r.x2>=0&&r.x2<=520&&r.y2>=0&&r.y2<=320);}
 const old=V([{kind:'circle',x:10,y:15,x2:110,y2:65,label:''}]);A.match(svg(old),/rx="50" ry="25"/);A.deepEqual(qs3Metrics(old[0]),{});
});
test('numeric Euclidean segment retains a stable support and scale across rotations and JSON roundtrip',()=>{
 const o={...p('O',230,170),diagramScale:{unit:'см',pxPerUnit:40}};for(const theta of [-180,-145,-90,0,45,90,120,180,360]){
 const n=qs3Node('segmentPolar','s',['O'],{distance:100,bearing:theta}),m=V([o,n]),s=m[1];eq(s.x2,230+100*Math.cos(theta*Math.PI/180));eq(s.y2,170-100*Math.sin(theta*Math.PI/180));eq(qs3Metrics(s,qs4ScaleOf(m)).length,2.5);
 const moved=V([{...o,x:250,x2:250,y:150,y2:150},s])[1];eq(moved.x2-s.x2,20);eq(moved.y2-s.y2,-20);A.deepEqual(V(JSON.parse(JSON.stringify(m))),m);}
 A.throws(()=>V([o,qs3Node('segmentPolar','s',['O'],{distance:0})]));A.throws(()=>V([o,qs3Node('segmentPolar','s',['absent'])]));A.throws(()=>V([{...o,diagramScale:{unit:'см',pxPerUnit:-2}}]));
});
test('mark notations are scoped; non-surface models and unmarked legacy paths are byte-independent of opt-in metadata',()=>{
 const k=[p('A',70,50),p('B',160,140),p('C',240,70),qs3Node('angle3','b',['A','B','C']),qs3Node('segment2','s',['B','C'])],v=V(k);const old=svg(v);
 A.doesNotMatch(old,/data-q4-/);A.equal(svg(V(k.map(o=>({...o,diagramScale:{unit:'см',pxPerUnit:30}})))),old);
 const marked=V(k.map(o=>o.id==='b'?{...o,angleMarks:3}:o.id==='s'?{...o,parallelMarks:2}:o));const rendered=svg(marked);A.equal((rendered.match(/data-q4-equal-angle=/g)||[]).length,2);A.equal((rendered.match(/data-q4-parallel=/g)||[]).length,2);A.throws(()=>V([{...k[0],angleMarks:3}]));A.throws(()=>V(k.map(o=>o.id==='s'?{...o,parallelMarks:4}:o)));
});
test('only closed selected dependencies move, exactly once; fixed or unselected supports block edits',async()=>{
 const input=JSON.parse(await fs.readFile(new URL('../demos/scientific04/geometry/01-inscribed-triangle.qmaterial',import.meta.url))),m=V(input.blocks[0].items.find(o=>o.kind==='diagram').model),all=m.map((_,i)=>i),oi=m.findIndex(o=>o.id==='O');A.deepEqual(qs4GroupRoots(m,all),[oi]);A.equal(qs4GroupRoots(m,all.filter(i=>i!==oi)),null);A.equal(qs4GroupRoots(m.map((o,i)=>i===oi?{...o,fixed:true}:o),all),null);
 const rot=qs4Similarity(m,all,30,.8,V),rad=rot.find(o=>o.id==='circ').construction.radius;eq(rad,117*.8);for(const id of ['A','B','C']){const a=m.find(v=>v.id===id),b=rot.find(v=>v.id===id),O=m[oi],t=-Math.PI/6;eq(b.x,O.x+.8*((a.x-O.x)*Math.cos(t)-(a.y-O.y)*Math.sin(t)));eq(b.y,O.y+.8*((a.x-O.x)*Math.sin(t)+(a.y-O.y)*Math.cos(t)));}A.throws(()=>qs4Similarity(m,all.filter(i=>m[i].id!=='tri'),30,.8,V));A.throws(()=>qs4Similarity(m,all,0,3,V));
 const shifted=V(m.map((o,i)=>i===oi?{...o,x:o.x+17,x2:o.x2+17,y:o.y+9,y2:o.y2+9}:o));for(let i=0;i<m.length;i++){eq(shifted[i].x-m[i].x,17);eq(shifted[i].y-m[i].y,9);}
});
