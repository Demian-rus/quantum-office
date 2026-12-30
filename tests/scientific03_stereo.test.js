import test from 'node:test';
import assert from 'node:assert/strict';
import {qwSolidMesh,qwSolidSection,qwSolidDefaults,qwValidateSolid,qwSolidDiagonals,qwSolidSVG} from '../src/core/work-solids.js';
const eps=1e-8,close=(a,b)=>assert.ok(Math.abs(a-b)<eps*Math.max(1,Math.abs(b)),a+' != '+b),theta=Math.atan(Math.sqrt(2))*180/Math.PI;
const cube=qwSolidMesh('solidCube',{side:4});
test('Central plane perpendicular to the body diagonal cuts exactly a regular hexagon; offset crosses a triangle then a vertex',()=>{
 const cut=f=>qwSolidSection(cube.vertices,cube.faces,theta,45,f),s=cut(0);
 assert.equal(s.points.length,6);close(s.area,12*Math.sqrt(3));
 s.points.forEach((v,i)=>{close(v.reduce((a,x,k)=>a+x*s.normal[k],0),s.d);close(Math.hypot(...v.map((x,k)=>x-s.points[(i+1)%6][k])),2*Math.sqrt(2));});
 assert.equal(cut(60).points.length,3);assert.equal(cut(100).points.length,1);close(cut(100).area,0);assert.equal(cut(-100).points.length,1);
});
test('Coplanar face, edge-on contact and tilted prism sections deduplicate coincident edge intersections',()=>{
 const q=(t,a,f)=>qwSolidSection(cube.vertices,cube.faces,t,a,f);
 for(const d of [-100,0,100]){const r=q(0,0,d);assert.equal(r.points.length,4);close(r.area,16);}
 assert.equal(q(90,45,100).points.length,2);
 for(const kind of ['solidBox','solidPyramid','solidTetrahedron','solidTriPrism','solidHexPrism','solidPyramidFrustum']){
  const mesh=qwSolidMesh(kind,qwSolidDefaults(kind)),s=qwSolidSection(mesh.vertices,mesh.faces,49,-57,8);assert.ok(s.points.length>=3&&s.area>0,kind);
  for(const p of s.points)close(p.reduce((a,x,i)=>a+x*s.normal[i],0),s.d);
 }
});
test('Space diagonals exclude edges; lengths use 3D coordinates not screen; changing view only changes the projection',()=>{
 const p={...qwSolidDefaults('solidBox'),length:6,width:3,height:2,diagonal:'0:6',section:true,vertexNames:true,faceOpacity:25},m=qwSolidMesh('solidBox',p),d=qwSolidDiagonals(m.vertices,m.faces);
 assert.equal(d.filter(v=>v.spatial).length,4);assert.equal(d.filter(v=>!v.spatial).length,12);close(d.find(v=>v.id==='0:6').length,7);assert.ok(!d.some(v=>v.id==='0:1'));
 const o={kind:'solidBox',x:10,y:15,x2:200,y2:205,solid:p};assert.deepEqual(qwValidateSolid(o),p);assert.throws(()=>qwValidateSolid({...o,solid:{...p,diagonal:'0:1'}}));
 const s=qwSolidSVG(o,'#345',1.8),r=qwSolidSVG({...o,solid:{...p,azimuth:-82}},'#345',1.8);assert.ok(s.includes('data-solid-diagonal="0:6"'));assert.ok(s.includes('data-solid-section=')&&s.includes('data-solid-face='));assert.notEqual(s,r);
});