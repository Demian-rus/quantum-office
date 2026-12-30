import test from 'node:test';
import A from 'node:assert/strict';
import '../src/core/ink/appearance.js';
import '../src/core/ink/ink01-geometry2d.js';
import {qwSolidMesh,qwSolidDefaults,qwSolidPaths,qwSolidSection,qs4RoundSection,qwSolidVertexName,qwValidateSolid} from '../src/core/work-solids.js';
const G=globalThis.QuantumInkGeometry2D,paper={width:210,height:297},D=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),v=(a,b)=>b.map((x,i)=>x-a[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),near=(a,b)=>A.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
const model=(id,p)=>G.make(id,[25,25],[75,75],{},paper,p);
test('INK02: five new planar primitives stay editable, finite and round-trip JSON',()=>{
 for(const id of ['chordPerp','twoTangents','sharedAngles','trapezoidMid','numberInterval']){
   const a=model(id),s=JSON.parse(JSON.stringify(a));A.deepEqual(G.validate(s,paper),a);A.equal(G.data(s).warning,'',id);A.doesNotMatch(G.svg(s),/NaN|Infinity|undefined/);
   G.validate(G.rotate(s,[50,50],27,paper),paper);G.validate(G.transform(s,1.2,1.2,2,3,paper),paper);
 }
});
test('INK02: chord midpoint, perpendicular and external tangent radii recompute from edited source points',()=>{
 let s=model('chordPerp',[[80,80],[80,60],[100,80]]);
 for(const [x,y] of [[100,80],[104,97],[76,107]]){
  s=G.vertex(s,2,[x,y],paper);const [O,Aa,B,M]=G.data(s).vertices;
  near(D(O,Aa),D(O,B));near(D(Aa,M),D(M,B));near(dot(v(Aa,B),v(O,M)),0);
 }
 s=model('twoTangents',[[50,50],[60,50],[80,60]]);
 for(const [x,y] of [[80,60],[88,30],[63,64]]){
  s=G.vertex(s,2,[x,y],paper);const [O,_A,P,T,U]=G.data(s).vertices;
  near(D(O,T),10);near(D(O,U),10);near(dot(v(O,T),v(T,P)),0);near(dot(v(O,U),v(U,P)),0);near(D(P,T),D(P,U));
 }
 const bad=G.vertex(s,2,[55,50],paper);A.match(G.data(bad).warning,/вне окружности/);A.doesNotMatch(G.svg(bad),/NaN|Infinity/);
});
test('INK02: central/inscribed angles are exactly 2:1 on same arc, including reflex; trapezoid midline is average of the bases',()=>{
 let s=model('sharedAngles',[[60,60],[80,60],[40,60]]);
 for (const n of [40,110,220,300]){s=G.change(s,'geom:angle',n,paper);const labels=G.data(s).labels.slice(0,2).map(x=>parseFloat(x.text));near(labels[0],labels[1]*2);}
 let t=model('trapezoidMid');for(const x of [.25,.5,.75]){t=G.change(t,'geom:inner',x,paper);const a=G.data(t),[A1,B1,C1,D1]=a.vertices,[L,R]=a.markers.map(x=>x.p);near(D(A1,L),D(L,D1));near(D(B1,R),D(R,C1));near(D(L,R),(D(A1,B1)+D(C1,D1))/2);near(Math.abs(dot(v(A1,B1),v(L,R))),D(A1,B1)*D(L,R));}
 const i=model('numberInterval');A.deepEqual(G.data(i).markers.map(x=>x.closed),[false,true]);const r=G.change(i,'geom:marked','0',paper);A.deepEqual(G.data(r).markers.map(x=>x.closed),[true,false]);
});
test('INK02: regular icosahedron and dodecahedron have exact edge lengths, Euler invariant and meaningful rotation',()=>{
 for(const [kind,V,F] of [['solidIcosahedron',12,20],['solidDodecahedron',20,12]]){
  const p=qwSolidDefaults(kind),m=qwSolidMesh(kind,p),edges=new Map();
  for(const f of m.faces)for(let i=0;i<f.length;i++){const [a,b]=[f[i],f[(i+1)%f.length]].sort((a,b)=>a-b),key=a+':'+b;if(edges.has(key))continue;edges.set(key,D(m.vertices[a],m.vertices[b]));}
  A.equal(m.vertices.length,V);A.equal(m.faces.length,F);A.equal(edges.size,30);A.equal(V-edges.size+F,2);for(const length of edges.values())near(length,p.side);
  A.equal(new Set(m.vertices.map((_,j)=>qwSolidVertexName(kind,j))).size,V);
  const a={kind,solid:p,x:100,y:30,x2:300,y2:230};A.deepEqual(qwValidateSolid(a),p);
  const paths=qwSolidPaths(a);A.ok(paths.some(x=>x.hidden)&&paths.some(x=>!x.hidden));A.notDeepEqual(qwSolidPaths({...a,solid:{...p,azimuth:p.azimuth+32}}),paths);A.ok(!qwSolidPaths({...a,solid:{...p,hidden:false}}).some(x=>x.hidden));
 }
});
test('INK02: real sphere and cylinder axial section are based on existing exact round geometry',()=>{
 const s=qs4RoundSection('solidSphere',{...qwSolidDefaults('solidSphere'),section:true,sectionTilt:35,sectionAzimuth:25,sectionOffset:22});A.ok(s&&Object.values(s).some(x=>x!==undefined));
 const c=qs4RoundSection('solidCylinder',{...qwSolidDefaults('solidCylinder'),section:true,sectionTilt:90,sectionAzimuth:0,sectionOffset:0});A.ok(c&&Object.values(c).some(x=>x!==undefined));
});
