import test from 'node:test';
import assert from 'node:assert/strict';
import {QW_LAB03,ql3Solve,ql3Parameters,ql3Diagram,ql3Check} from '../src/core/scientific-physics-lab.js';
import {qwScientificConstruction as build} from '../src/core/scientific-constructions.js';
import {qc3Solve} from '../src/core/scientific-dc03.js';
import {qwValidateDiagram} from '../src/core/work-model.js';
const eq=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,JSON.stringify([a,b])),P=(k,p)=>({...ql3Parameters(k),...p}),S=(k,p)=>ql3Solve(k,P(k,p));
for(const [k,s] of Object.entries(QW_LAB03))test(k+' / model persistence and all field corners',()=>{
 const keys=Object.keys(s.fields);for(let mask=-1;mask<(1<<keys.length);mask++){
  const p=Object.fromEntries(keys.map((n,i)=>[n,s.fields[n][mask<0?'value':mask&(1<<i)?'max':'min']]));
  const v=build(k,p);assert.deepEqual(v[0].physicsRecipe,{v:2,key:k,parameters:p});assert.deepEqual(qwValidateDiagram(JSON.parse(JSON.stringify(v))),v);
  assert.equal(new Set(v.map(o=>o.id)).size,v.length);
 }
 assert.throws(()=>ql3Check({v:2,key:k,parameters:{}}));assert.throws(()=>ql3Solve(k,{...ql3Parameters(k),injected:42}));
});
test('ballistic symmetry, apex and range, stable g',()=>{const r=S('ball03',{angle:45,phase:.5}),a=S('ball03',{angle:60}),b=S('ball03',{angle:30});eq(r.y,r.H);eq(r.vy,0);eq(r.range,14**2/9.81);eq(a.range,b.range);});
test('incline, reaction, projections and static/kinetic transition',()=>{const z=S('slope03',{angle:30,mu:.8}),r=S('slope03',{angle:30,mu:.1});eq(z.accel,0);eq(z.friction,z.drive);eq(r.N**2+r.drive**2,r.W**2);eq(r.accel,9.81*(.5-.1*Math.sqrt(3)/2));const v=build('slope03');assert.ok(v.some(o=>o.id.endsWith('-componentT')));});
test('uncoupled horizontal oscillator conserves energy and period',()=>{for(const t of [0,.5,1.2,3.8]){const r=S('spring03',{time:t});eq(r.Ek+r.Ep,r.E);eq(r.F,-25*r.x);eq(r.T,2*Math.PI/5);}});
test('lever signs and constrained pulley displacement',()=>{eq(S('lever03',{}).net,0);assert.ok(S('lever03',{right:3}).net<0);const a=S('block03',{m1:3,m2:1,phase:.7}),b=S('block03',{m1:1,m2:3,phase:.7});eq(a.a,-b.a);eq(a.T,b.T);eq(a.shift,-b.shift);eq(b.shift,.5*b.a*b.t*b.t);eq(S('block03',{m1:2,m2:2}).shift,0);});
test('thin lens finite, virtual, diverging, focal singular',()=>{const r=S('lens03',{f:10,u:20});eq(r.v,20);eq(r.mag,-1);const v=S('lens03',{f:10,u:5});eq(v.v,-10);eq(v.mag,2);const d=S('lens03',{type:1,f:10,u:20});eq(1/d.f,1/d.v+.05);assert.equal(S('lens03',{f:10,u:10}).atInfinity,true);});
test('refraction critical branch including exact threshold and equal media',()=>{const c=Math.asin(2/3)*180/Math.PI;eq(S('tir03',{angle:c}).b,Math.PI/2);assert.ok(S('tir03',{angle:c+.001}).tir);eq(S('tir03',{angle:30}).b,Math.asin(.75));assert.ok(!build('tir03',P('tir03',{n1:1,n2:1})).some(o=>o.id.endsWith('reflection')));});
test('pendulum small-angle period, mirror symmetry, prism signed Snell including total reflection',()=>{const p=S('pend03',{time:0});eq(p.v,0);eq(p.T,2*Math.PI/Math.sqrt(9.81));eq(S('mirror03',{}).image,-12);for(const n of [1.1,1.5,1.8])for(const a of [25,40,55])for(const i of [18,40,60]){const z=S('prism03',{n,angle:a,incidence:i});eq(Math.sin(z.i),n*Math.sin(z.r1));eq(z.i2+z.r1,z.A);if(z.tir)assert.ok(n*Math.sin(z.i2)>1);else eq(n*Math.sin(z.i2),Math.sin(z.e));}});
const part=(kind,id,value)=>({kind,id,...(value!==undefined?{electricValue:value}:{})}),w=(i,a,b,c,d)=>({kind:'wireOrth',id:'w'+i,links:{start:{id:a,port:b},end:{id:c,port:d}}});
test('modified nodal solve on independent native topology: series→parallel, short, dangling and missing value',()=>{
 const p=[part('cell','S',12),part('resistor','A',6),part('resistor','B',3)];
 const series=[...p,w(1,'S','L','A','L'),w(2,'A','R','B','L'),w(3,'B','R','S','R')];eq(qc3Solve(series).R,9);eq(qc3Solve(series).total,4/3);
 const parallel=[...p,w(1,'S','L','A','L'),w(2,'S','L','B','L'),w(3,'A','R','S','R'),w(4,'B','R','S','R')];eq(qc3Solve(parallel).R,2);eq(qc3Solve(parallel).total,6);
 assert.equal(qc3Solve([...series,w(9,'S','L','S','R')]).ok,false);
 assert.equal(qc3Solve([...series,{kind:'wireOrth',id:'stray'}]).ok,false);
 assert.equal(qc3Solve(series.map(o=>o.id==='B'?{kind:o.kind,id:o.id}:o)).ok,false);
});
test('opened switch / ammeter / voltmeter / free rewiring overrides recipe, no stale readings',()=>{
 const v=build('mixed03');for(const closed of [0,1]){const q=build('mixed03',P('mixed03',{closed})),r=qc3Solve(q),net=S('mixed03',{closed});eq(r.total,net.I);eq(Math.abs(r.items['lab3-mixed03-A'].I),net.I);eq(Math.abs(r.items['lab3-mixed03-V'].U),net.V);eq(Math.abs(r.items['lab3-mixed03-r3'].I),net.I3);}
 const q=structuredClone(v);q.find(o=>o.id.endsWith('-r1')).electricValue=14;const k=qwValidateDiagram(q);eq(qc3Solve(k).R,16);assert.equal(k[0].physicsRecipe.parameters.r1,14);
 const free=q.filter(o=>!o.id.endsWith('-wf'));const custom=qwValidateDiagram(free);assert.equal(custom[0].physicsRecipe,undefined);eq(qc3Solve(custom).total,12/20);
});