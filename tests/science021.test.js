import test from 'node:test';
import assert from 'node:assert/strict';
import {QW_SOLIDS,qwSolidDefaults,qwSolidPaths} from '../src/core/work-solids.js';
import {qwValidateDiagram} from '../src/core/work-model.js';
import {qwHitDiagram} from '../src/core/work-geometry.js';
const make=(kind,params={})=>({kind,x:10,y:10,x2:150,y2:150,label:'',solid:{...qwSolidDefaults(kind),...params}});
const paths=(kind,params)=>qwSolidPaths(make(kind,params));
const hidden=(kind,params)=>paths(kind,params).filter(v=>v.hidden);
test('orthographic projections fit the frame and hide only invisible edges',()=>{
 for(const kind of Object.keys(QW_SOLIDS))for(const elevation of [-90,-72,-20,0,20,72,90])for(const azimuth of [-180,0,28,90]){
  const opts={elevation,azimuth},all=paths(kind,opts);
  assert.ok(all.length);
  for(const path of all){
   assert.doesNotMatch(path.d,/NaN|Infinity/);
   for(const p of path.points)assert.ok(Math.hypot(p.x-80,p.y-80)<=70.000001);
  }
  assert.deepEqual(paths(kind,{...opts,hidden:false}),all.filter(v=>!v.hidden));
  if(kind==='solidSphere')for(const p of all.find(v=>!v.hidden).points)
   assert.ok(Math.abs(Math.hypot(p.x-80,p.y-80)-70)<1e-7);
 }
});
test('hidden edges follow faces and silhouettes above and below',()=>{
 for(const kind of ['solidCube','solidBox']){
  assert.equal(paths(kind).length,12);assert.equal(hidden(kind).length,3);
  assert.notDeepEqual(hidden(kind),hidden(kind,{azimuth:-28}));
 }
 assert.equal(paths('solidPyramid').length,8);
 assert.equal(hidden('solidPyramid').length,3);
 assert.equal(hidden('solidPyramid',{elevation:85}).length,0);
 assert.equal(hidden('solidPyramid',{elevation:-85}).length,4);
 assert.ok(hidden('solidCylinder')[0].points[0].y>80);
 assert.ok(hidden('solidCylinder',{elevation:-20})[0].points[0].y<80);
 assert.equal(hidden('solidCone').length,1);
 assert.equal(hidden('solidCone',{elevation:-20}).length,0);
 assert.equal(paths('solidCone',{elevation:80}).length,1);
 assert.equal(paths('solidSphere',{elevation:90}).length,1);
});
test('mixed diagram round trip, corrupt data rejected, lines selectable',()=>{
 const line={kind:'line',x:10,y:80,x2:140,y2:80,label:''};
 const data=[line,...Object.keys(QW_SOLIDS).map(k=>make(k))];
 assert.deepEqual(qwValidateDiagram(JSON.parse(JSON.stringify(data))),data);
 for(const bad of [{height:0},{radius:null},{projection:'perspective'},{elevation:100},{hidden:'no'}])
  assert.throws(()=>qwValidateDiagram([make('solidCone',bad)]));
 assert.throws(()=>qwValidateDiagram([{...make('solidCube'),x2:50}]));
 assert.equal(qwHitDiagram([line,make('solidCube')],{x:80,y:80},1),0);
 assert.equal(qwHitDiagram([make('solidCube')],{x:80,y:80}),0);
});
