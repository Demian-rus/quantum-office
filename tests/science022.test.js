import test from 'node:test';
import assert from 'node:assert/strict';
import {QW_SOLIDS,qwSolidDefaults,qwSolidPaths,qwSolidMesh} from '../src/core/work-solids.js';
import {qwObjectBounds,qwHitObject,qwRotatePoint} from '../src/core/work-geometry.js';
import {qwValidateDiagram} from '../src/core/work-model.js';
import {qwDiagramSVG} from '../src/core/work-content.js';
const make=(kind,elevation=20,azimuth=28,width=2)=>({kind,x:0,y:0,x2:300,y2:300,label:'',rotation:31,style:{width,stroke:'#000000'},solid:{...qwSolidDefaults(kind),azimuth,elevation}});
test('mesh incidence, winding, shared endpoints and regular tetrahedron',()=>{
 const counts=[12,12,8,9,6,18,12];
 for(const kind of Object.keys(QW_SOLIDS).filter(k=>!QW_SOLIDS[k][1].radius)){
  const {vertices,faces}=qwSolidMesh(kind,qwSolidDefaults(kind)),edges=new Set();
  for(const face of faces)face.forEach((i,n)=>{
   const j=face[(n+1)%face.length];assert.ok(!edges.has(i+':'+j));edges.add(i+':'+j);
   if(kind==='solidTetrahedron')assert.ok(Math.abs(Math.hypot(...vertices[i].map((x,k)=>x-vertices[j][k]))-4)<1e-12);
  });
  assert.equal(edges.size,counts.shift()*2);
  for(const edge of edges)assert.ok(edges.has(edge.split(':').reverse().join(':')));
  assert.equal(qwSolidPaths(make(kind)).length,edges.size/2);
 }
 assert.equal(qwSolidPaths(make('solidCube',0,0)).length,4);
});
test('tangent generators touch both projected rims, including inverted frusta',()=>{
 for(const kind of ['solidCone','solidConeFrustum','solidCylinder'])for(const e of [-45,-12,18,40]){
  const o=make(kind,e);if(kind==='solidConeFrustum'&&e===40)o.solid.topRadius=3;
  const paths=qwSolidPaths(o),lines=paths.filter(p=>!p.arc);
  assert.equal(lines.length,2);
  for(const {points:[a,b]} of lines)for(const point of kind==='solidCone'?[b]:[a,b]){
   const candidates=paths.filter(p=>p.arc).map(({arc:{cx,cy,rx,ry}})=>{
    const x=(point.x-cx)/rx,y=(point.y-cy)/ry;
    return Math.abs(x*x+y*y-1)+Math.abs((a.x-b.x)*x/rx+(a.y-b.y)*y/ry);
   });
   assert.ok(Math.min(...candidates)<1e-8);
  }
 }
 const visible=(k,e)=>qwSolidPaths(make(k,e)).filter(p=>!p.hidden).length;
 assert.equal(visible('solidConeFrustum',90),2);assert.equal(visible('solidConeFrustum',-90),1);
 assert.equal(visible('solidHemisphere',90),1);assert.equal(visible('solidHemisphere',0),2);
 assert.equal(qwSolidPaths(make('solidHemisphere',-35)).some(p=>p.hidden),false);
});
test('all twelve rotated bounds include ink and stroke, axial views are finite, hit testing follows contours',()=>{
 assert.equal(Object.keys(QW_SOLIDS).length,12);
 for(const k of Object.keys(QW_SOLIDS))for(const e of [-90,-89.999,-0.001,0,24,89.999,90])for(const width of [0.5,3,12]){
  const o=make(k,e,0,width),b=qwObjectBounds(o),r=width/2-1e-7;
  const svg=qwDiagramSVG(qwValidateDiagram([o]));
  assert.doesNotMatch(svg,/NaN|Infinity|data-view-handle|data-solid-resize/);
  for(const path of qwSolidPaths(o)){
   const hit=qwRotatePoint(path.points[0],{x:150,y:150},31);
   assert.ok(qwHitObject(o,hit,0));
   for(const p of path.points){
    const v=qwRotatePoint(p,{x:150,y:150},31);
    assert.ok(v.x-r>=b.x&&v.x+r<=b.x2&&v.y-r>=b.y&&v.y+r<=b.y2);
   }
  }
 }
 assert.throws(()=>qwValidateDiagram([make('solidCube'),{...make('solidCube'),kind:'futureSolid'}]),/Неизвестная фигура/);
});
