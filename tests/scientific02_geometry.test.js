import test from 'node:test';
import assert from 'node:assert/strict';
import {qwValidateDiagram as validate,qwResolveDiagram as resolve} from '../src/core/work-model.js';
import {qwDiagramSVG} from '../src/core/work-content.js';
import {qwHitDiagram} from '../src/core/work-geometry.js';
import {qs2NewNode as node,qs2TriangleMetrics,QS2_TRIANGLE_KINDS} from '../src/core/scientific-geometry.js';
const eq=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<=t,JSON.stringify({a,b,t})),at=(a,b)=>{eq(a.x,b.x);eq(a.y,b.y);};
const tri=(A=[240,65],B=[130,245],C=[390,245])=>{const vertices=[A,B,C].map(([x,y],i)=>({x,y,label:'ABC'[i]}));return {kind:'triangle',id:'t',vertices,x:Math.min(...vertices.map(v=>v.x)),x2:Math.max(...vertices.map(v=>v.x)),y:Math.min(...vertices.map(v=>v.y)),y2:Math.max(...vertices.map(v=>v.y)),label:''};};
const line=(id,x,y,x2,y2,kind='line')=>({kind,id,x,y,x2,y2,label:''}),circle=(id,x,y,r)=>line(id,x-r,y-r,x+r,y+r,'circle');
const cross=(branch=0)=>node('intersection','l','p'+branch,0,'r',branch);
const all=t=>validate([t,...Object.keys(QS2_TRIANGLE_KINDS).map(kind=>node(kind,'t',kind))]);
test('all triangle constructions follow stable triangle/vertex refs after edit, serialized order independent',()=>{
 for(const t of [tri(),tri([320,105]),tri([50,155]),tri([170,210],[170,110],[280,210])]){
  const m=all(t),o=Object.fromEntries(m.map(o=>[o.id,o])),[A,B,C]=t.vertices;
  const M=o.median,H=o.altitude,O=o.circumcenter,I=o.incenter;
  eq(M.x2,(B.x+C.x)/2);eq(M.y2,(B.y+C.y)/2);at(M,A);at(H,A);
  eq((H.x2-A.x)*(C.x-B.x)+(H.y2-A.y)*(C.y-B.y),0);at(o.altitudeFoot,{x:H.x2,y:H.y2});at(o.sideMidpoint,{x:M.x2,y:M.y2});
  const r=(o.circumcircle.x2-o.circumcircle.x)/2,ri=(o.incircle.x2-o.incircle.x)/2;for(const P of t.vertices)eq(Math.hypot(P.x-O.x,P.y-O.y),r);
  for(let j=0;j<3;j++){const b=t.vertices[j],c=t.vertices[(j+1)%3];eq(Math.abs((c.x-b.x)*(I.y-b.y)-(c.y-b.y)*(I.x-b.x))/Math.hypot(c.x-b.x,c.y-b.y),ri);}
  const D=o.internalBisector,db=Math.hypot(D.x2-B.x,D.y2-B.y),dc=Math.hypot(D.x2-C.x,D.y2-C.y);eq(db/dc,Math.hypot(A.x-B.x,A.y-B.y)/Math.hypot(A.x-C.x,A.y-C.y));
  assert.deepEqual(validate(JSON.parse(JSON.stringify(m))).map(v=>v.id),m.map(v=>v.id));assert.deepEqual(validate([...m].reverse()).reverse(),m);eq(qs2TriangleMetrics(t.vertices).angles.reduce((a,b)=>a+b),180);
 }
});
test('rotation is applied once; circle centre and median in world coordinates',()=>{
 const t=tri([100,100],[180,100],[100,160]);t.rotation=90;const o=Object.fromEntries(all(t).map(o=>[o.id,o]));
 at(o.circumcenter,{x:140,y:130});at(o.median,{x:170,y:90});at({x:o.median.x2,y:o.median.y2},{x:140,y:130});
});
test('collinear source hides undefined constructions including chained midpoint; moving back restores exact state',()=>{
 const t=tri([100,120],[200,120],[300,120]);const m=all(t);for(const n of m.slice(1))assert.equal(n.geometryValid,false);
 const mid=node('median','t','m');const model=validate([t,mid,{kind:'point',id:'point-mid',x:0,y:0,x2:0,y2:0,construction:{kind:'midpoint',reference:'m'}}]);
 assert.equal(model[2].geometryValid,false);assert.equal(qwHitDiagram(model,{x:0,y:0}),-1);
 assert.doesNotMatch(qwDiagramSVG(model,false),/data-qw-label-owner="d:2"/);
 model[0]=tri([100,60],[200,120],[300,120]);assert.deepEqual(validate(JSON.parse(JSON.stringify(model))),validate([model[0],mid,{kind:'point',id:'point-mid',x:0,y:0,x2:0,y2:0,construction:{kind:'midpoint',reference:'m'}}]));
});
test('segment, ray and extended line intersection obey support intervals and angular tolerance',()=>{
 const l=line('l',20,100,120,100), r=line('r',70,50,70,130),p=cross();
 at(validate([l,r,p])[2],{x:70,y:100});r.x=r.x2=130;assert.equal(validate([l,r,p])[2].geometryValid,false);
 l.kind='ray';at(validate([l,r,p])[2],{x:130,y:100});r.x=r.x2=10;assert.equal(validate([l,r,p])[2].geometryValid,false);
 l.kind='infiniteLine';at(validate([l,r,p])[2],{x:10,y:100});r.x=40;r.x2=140;r.y=r.y2=105;assert.equal(validate([l,r,p])[2].geometryValid,false);
});
test('secant, tangent, disjoint lines and partial segments retain named roots after motion',()=>{
 const r=circle('r',100,100,50),l=line('l',0,100,170,100);let m=validate([l,r,cross(),cross(1)]);
 at(m[2],{x:50,y:100});at(m[3],{x:150,y:100});l.x=75;m=validate([l,r,cross(),cross(1)]);assert.equal(m[2].geometryValid,false);at(m[3],{x:150,y:100});
 l.x=0;l.y=l.y2=50;m=validate([l,r,cross(),cross(1)]);at(m[2],{x:100,y:50});assert.equal(m[3].geometryValid,false);
 l.y=l.y2=49;assert.ok(validate([l,r,cross(),cross(1)]).slice(2).every(p=>p.geometryValid===false));
});
test('two circles: secant points satisfy both radii; disjoint/contained/concentric/stretched invalid',()=>{
 const a=circle('l',120,120,50),b=circle('r',180,120,50);let m=validate([a,b,cross(),cross(1)]);at(m[2],{x:150,y:160});at(m[3],{x:150,y:80});
 for(const b of [circle('r',120,120,50),circle('r',120,120,25),circle('r',230,120,50),{...circle('r',180,120,50),y2:178}])assert.equal(validate([a,b,cross()])[2].geometryValid,false);
});
test('invalid/cyclic refs and nonpoint intersections reject, historical diagrams unchanged',()=>{
 const l=line('l',10,10,120,110),r=line('r',110,10,10,110);assert.deepEqual(validate([l,r]),[l,r]);
 assert.throws(()=>validate([l,cross()]));assert.throws(()=>validate([l,r,{...cross(),kind:'line'}]));assert.throws(()=>validate([l,r,{...cross(),construction:{...cross().construction,branch:2}}]));
 assert.throws(()=>resolve([{...l,construction:{kind:'parallel',reference:'r'}},{...r,construction:{kind:'parallel',reference:'l'}}]),/Циклическая/);
});
test('centre and tangent through a dynamic secant point stay radial-orthogonal, invalid when off-circle',()=>{
 const r=circle('r',100,100,50),l=line('l',20,120,190,120),P=cross(1),O=node('circleCenter','r','o'),T=node('tangentAt','r','t',0,P.id);
 const m=validate([r,l,P,O,T]);at(m[3],{x:100,y:100});at(m[4],m[2]);
 eq((m[4].x2-m[4].x)*(m[2].x-m[3].x)+(m[4].y2-m[4].y)*(m[2].y-m[3].y),0);
 const moved=validate([circle('r',115,120,40),l,P,O,T]);at(moved[3],{x:115,y:120});at(moved[2],{x:155,y:120});
 moved[1].y=moved[1].y2=169;const invalid=validate(moved);assert.equal(invalid[2].geometryValid,false);assert.equal(invalid[4].geometryValid,false);assert.deepEqual(validate(invalid),invalid);
 const manual=line('manual',110,110,110,110,'point');assert.equal(validate([r,manual,node('tangentAt','r','t',0,'manual')]).at(-1).geometryValid,false);
});
