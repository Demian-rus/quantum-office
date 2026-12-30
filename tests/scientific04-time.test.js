import test from 'node:test';
import assert from 'node:assert/strict';
import {QW_TIME04,qt04State,qt04Duration,qt04Wave} from '../src/core/scientific-time04.js';
import {ql3Parameters,ql3Solve} from '../src/core/scientific-physics-lab.js';
import {qwScientificConstruction as build} from '../src/core/scientific-constructions.js';
import {qwValidateDiagram} from '../src/core/work-model.js';
const g=9.81,eq=(actual,expected,tol=1e-8)=>assert.ok(Math.abs(expected-actual)<tol,JSON.stringify({actual,expected}));
const params=(k,x={})=>({...ql3Parameters(k),...x});
const f=(k,t,raw={})=>qt04State(k,params(k,raw),t);
test('Mechanics: fall from rest and two independent components of a ball thrown horizontally or obliquely',()=>{
 for(const key of ['fall04','horizontal04','flight04']){const p=params(key),T=qt04Duration(key,p),first=f(key,0),z=f(key,T),one=f(key,.3*T),two=f(key,.75*T);eq(z.y,0);eq(one.vx,two.vx);eq(one.ay,-g);eq(z.Ek+z.Ep,first.Ek+first.Ep);eq(z.x-first.x,one.vx*T);}
 const fall=params('fall04'),T=Math.sqrt(2*fall.height/g);eq(f('fall04',T/2).y,fall.height*.75);
 const a=f('flight04',0),top=f('flight04',a.end/2);eq(top.vy,0);assert.ok(top.vx>0);eq(f('horizontal04',0).end,T);
});
test('Incline: rest, kinetic regime and full energy accounting including dissipated heat',()=>{
 const r=f('ramp04',2,{mu:.7,angle:30});eq(r.s,0);eq(r.friction,r.drive);
 const m=params('ramp04'),z=f('ramp04',100),a=f('ramp04',0),u=f('ramp04',.35*z.end);eq(z.s,m.length);eq(u.Ek+u.Ep+u.heat,a.Ep);eq(z.Ek+z.heat,a.Ep);eq(u.acc,g*(.5-m.mu*Math.sqrt(3)/2));
});
test('Pendulum: small-angle analytic period, direction of tangent and energy; spring: Hooke acceleration, conserved energy',()=>{
 for(const key of ['pendulum04','oscillator04']){const p=params(key),a=f(key,0),b=f(key,a.T/4),z=f(key,a.T);eq(z.coord,a.coord);eq(b.coord,0);eq(a.Ep,b.Ek);eq(z.vel,0);
  for(const frac of [.2,.33,.79]){const v=f(key,frac*a.T);eq(v.Ek+v.Ep,a.Ep);eq(v.acc,-((2*Math.PI/a.T)**2)*v.coord);}
  if(key==='pendulum04'){eq(a.T,2*Math.PI*Math.sqrt(p.length/g));eq(b.vy,0);assert.ok(b.vx<0);}else eq(a.T,2*Math.PI*Math.sqrt(p.mass/p.k));}
});
test('Uniform orbit: speed tangent, acceleration inward, diameter unchanging',()=>{
 const p=params('orbit04');for(const t of [0,.24,.82,1.8,5]){const a=f('orbit04',t),w=2*Math.PI/p.period;eq(Math.hypot(a.x,a.y),p.radius);eq(a.x*a.vx+a.y*a.vy,0);eq(a.ax,-w*w*a.x);eq(a.ay,-w*w*a.y);eq(a.Ek,.5*p.mass*(w*p.radius)**2);}
});
test('Waves: phase velocity, derivative of probe signal and stationary nodes/antinodes',()=>{
 const p=params('wave04'),x=.8,t=.47,dt=.08,c=p.frequency*p.lambda;eq(qt04Wave('wave04',p,x+c*dt,t+dt).y,qt04Wave('wave04',p,x,t).y);
 const b=params('interference04',{delta:0});for(const t of [0,.16,.75,1,1.33]){const a=qt04Wave('interference04',b,0,t);eq(a.y,0);eq(a.v,0);eq(a.a,0);eq(qt04Wave('interference04',b,b.lambda/4,t).y,2*b.amp/100*Math.cos(2*Math.PI*b.frequency*t));}
 for(const key of ['wave04','interference04']){const p=params(key),h=1e-6,L=qt04Wave(key,p,x,t-h),R=qt04Wave(key,p,x,t+h),C=qt04Wave(key,p,x,t);eq((R.y-L.y)/(2*h),C.v);eq((R.v-L.v)/(2*h),C.a);}
});
test('RC: analytically correct time constant/SI conversion, and no fabricated transient after rewiring',()=>{
 const p=params('rc04'),t=p.R*p.C/1000,r=f('rc04',t),first=f('rc04',0);eq(r.U,p.emf*(1-1/Math.E));eq(r.I,p.emf/(Math.E*p.R));eq(r.q,p.C*r.U);eq(r.E,.5*p.C*r.U**2/1000);eq(first.U,0);eq(first.I,p.emf/p.R);
 const v=build('rc04');assert.equal(v[0].physicsRecipe.key,'rc04');const broken=qwValidateDiagram(v.filter(o=>!o.id.endsWith('-right')));assert.equal(broken[0].physicsRecipe,undefined);assert.match(broken.find(o=>o.id.endsWith('-readout')).label,/недоступен/);
});
test('Every measured channel: true model position in seconds, editable graph vertices and native closed roundtrip',()=>{
 for(const [key,def] of Object.entries(QW_TIME04))for(let q=0;q<def.fields.plot.choices.length;q++){const p=params(key,{phase:.415,plot:q}),r=ql3Solve(key,p),doc=build(key,p),v=doc.find(o=>o.id.endsWith('-reading')),trace=doc.find(o=>o.id.endsWith('-trace'));eq(r.t,.415*r.end);assert.ok(Number.isFinite(r.values[q]));assert.equal(trace.kind,'polyline');assert.equal(trace.vertices.length,40);eq((v.x+v.x2)/2,332+.415*(496-332),1e-6);assert.deepEqual(qwValidateDiagram(JSON.parse(JSON.stringify(doc))),doc);}
});
test('Thin lens: finite/virtual/focal limit factually distinct, double focus markers, bounded explanatory caption',()=>{
 for(const u of [5,10,20,24,32]){const m=build('lens03',params('lens03',{f:10,u}));assert.ok(m.some(o=>o.id.endsWith('-fL2')));assert.ok(m.find(o=>o.id.endsWith('-note')).label.length<70);const state=ql3Solve('lens03',params('lens03',{u}));if(u===10)assert.equal(state.atInfinity,true);else eq(1/10,1/u+1/state.v);}
});
