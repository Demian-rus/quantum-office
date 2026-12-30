import test from 'node:test';
import assert from 'node:assert/strict';
import {PS03_SHAPES,PS03_SHAPE_GROUPS,ps03MakeShape,ps03ShapeSpec,ps03ValidateShape} from '../src/core/ps03-shapes.js';
import {ps02MakeElement} from '../src/core/ps02-left.js';
import {validateStudioProject} from '../src/core/studio-model.js';
test('PS03 eight groups contain at least 80 visually distinct native geometry specifications (not color or rotation)',()=>{
 const ids=PS03_SHAPES.map(s=>s.id),signatures=new Set();
 assert.equal(new Set(ids).size,ids.length);
 assert.equal(PS03_SHAPE_GROUPS.length,8);
 for(const s of PS03_SHAPES){
  const [o]=ps03MakeShape(s.id),spec=ps03ShapeSpec(o.psShape);
  assert.ok(spec.d,s.id);assert.ok(PS03_SHAPE_GROUPS.some(g=>g[0]===s.group),s.id);
  signatures.add(JSON.stringify([spec.d,spec.params,spec.open]));
  assert.deepEqual(ps02MakeElement(s.id),[o]);
  assert.ok(ps03ValidateShape(o));
  for(const [w,h] of [[64,64],[1080,1920],[4096,4096],[4096,64]]){
   const strokes=ps03MakeShape(s.id,w,h);assert.doesNotThrow(()=>validateStudioProject({version:1,width:w,height:h,bg:'#ffffff',strokes}));
   assert.ok(strokes[0].points.flat().every(Number.isFinite));
  }
 }
 assert.ok(signatures.size>=80,signatures.size);
 assert.equal(ps03MakeShape('shape-not-real').length,0);
});
test('parametric star, polygon, sector, line and callout updates change the same render path without mutating defaults',()=>{
 for(const [id,k,v] of [['shape-star-5','rays',11],['shape-star-5','inner',.6],['shape-polygon-5','sides',9],['shape-sector','angle',230],['shape-speech-box','tail','right'],['shape-line','dash','dot'],['shape-line','end','diamond']]){
  const [o]=ps03MakeShape(id),before=ps03ShapeSpec(o.psShape);
  o.psShape.params[k]=v;assert.doesNotThrow(()=>ps03ValidateShape(o));assert.notDeepEqual(ps03ShapeSpec(o.psShape),before);
  assert.deepEqual(ps03ShapeSpec(ps03MakeShape(id)[0].psShape),before);
 }
});
test('shape model rejects untrusted profile, injected path, invalid enum, noninteger rays and missing metadata',()=>{
 const make=()=>ps03MakeShape('shape-star-5')[0];
 for(const mutate of [s=>s.psShape.id='../../external',s=>s.psShape.params.rays=3,s=>s.psShape.params.rays=5.5,s=>s.psShape.params.inner=0,s=>s.psShape.params.path='M 0 0',s=>delete s.psShape.params.rays,s=>s.strokeColor='url(...)',s=>s.points.push([1,2]),s=>s.tool='image']){
 const o=make();mutate(o);assert.throws(()=>ps03ValidateShape(o));}
});