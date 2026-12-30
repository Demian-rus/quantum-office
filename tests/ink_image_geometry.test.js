import test from 'node:test';
import assert from 'node:assert/strict';
import {FULL_CROP,validateImageFrame,normalizeRotation,imageCorners,imageBounds,imageInRect,
 rotateImage,resizeImageCorner,cropImageFrame,fitImageFrame,translateImage,reorderInkObjects} from '../src/core/ink/image-geometry.js';
const frame=(overrides={})=>({x:20,y:30,width:40,height:20,rotation:0,crop:{...FULL_CROP},...overrides});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,JSON.stringify([a,b]));
const point=(a,b)=>{close(a.x,b.x);close(a.y,b.y);};
test('image fitting preserves aspect and centers in physical mm',()=>{
 const f=fitImageFrame(1600,800,{x:10,y:20,width:90,height:80});
 assert.deepEqual(f,{x:10,y:37.5,width:90,height:45,rotation:0,crop:FULL_CROP});
 assert.throws(()=>fitImageFrame(0,800,{x:0,y:0,width:90,height:80}));
});
test('reject invalid frame, crop and rotation',()=>{
 for(const bad of [{width:0},{height:-1},{x:Infinity},{rotation:-1},{rotation:360},{crop:{left:.5,top:0,right:.2,bottom:1}}])
  assert.throws(()=>validateImageFrame(frame(bad)));
 assert.throws(()=>normalizeRotation(NaN));
 assert.equal(normalizeRotation(-90),270);assert.equal(normalizeRotation(725),5);
});
test('rotated corners and AABB use frame centre',()=>{
 const f=rotateImage(frame(),90);
 const b=imageBounds(f);for(const [k,v] of Object.entries({x:30,y:20,u:50,v:60}))close(b[k],v);
 point(imageCorners(f)[0],{x:50,y:20});
 assert.equal(frame().rotation,0);
});
test('marquee contains, touches, intersects and rejects a rotated AABB-only corner',()=>{
 const f=frame({x:20,y:30,width:40,height:20,rotation:45});
 assert.equal(imageInRect(f,{x:0,y:0,u:100,v:100}),true);
 assert.equal(imageInRect(f,{x:39,y:39,u:41,v:41}),true);
 const a=imageBounds(f);
 assert.equal(imageInRect(f,{x:a.x,y:a.y,u:a.x+.1,v:a.y+.1}),false);
 const p=imageCorners(f)[0];
 assert.equal(imageInRect(f,{x:p.x,y:p.y,u:p.x,v:p.y}),true);
 assert.equal(imageInRect(f,{x:100,y:100,u:120,v:120}),false);
 assert.equal(imageInRect(frame(),{x:0,y:40,u:20,v:40}),true);
});
test('all four resize handles preserve ratio, rotation, crop, and opposite anchor',()=>{
 for(const rotation of [0,37,90,183,359]){
  const f=frame({rotation}),cs=imageCorners(f);
  for(const [i,name] of ['nw','ne','se','sw'].entries()){
   const anchor=cs[(i+2)%4],p=cs[i],target={x:anchor.x+(p.x-anchor.x)*1.7,y:anchor.y+(p.y-anchor.y)*1.7};
   const g=resizeImageCorner(f,name,target);
   close(g.width/f.width,1.7);close(g.height/f.height,1.7);
   assert.equal(g.rotation,rotation);assert.deepEqual(g.crop,f.crop);
   point(imageCorners(g)[(i+2)%4],anchor);point(imageCorners(g)[i],target);
  }
 }
});
test('resize cannot mirror or collapse',()=>{
 const f=frame({rotation:29}),a=imageCorners(f)[2];
 const g=resizeImageCorner(f,'nw',a,1);
 close(g.height,1);close(g.width,2);point(imageCorners(g)[2],a);
 assert.throws(()=>resizeImageCorner(f,'bad',a));
});
test('crop preserves original physical scale, rotated location and supports reversible reveal',()=>{
 for(const rotation of [0,45,90,270]){
  const f=frame({rotation}),g=cropImageFrame(f,{left:.25,top:.1,right:.75,bottom:.9});
  close(g.width,20);close(g.height,16);
  const expanded=cropImageFrame(g,FULL_CROP);
  for(const key of ['x','y','width','height','rotation'])close(expanded[key],f[key]);
  assert.deepEqual(expanded.crop,FULL_CROP);
  assert.deepEqual(f.crop,FULL_CROP);
 }
 const f=frame(),g=cropImageFrame(f,{left:.25,top:0,right:1,bottom:1});
 assert.equal(g.x,30);assert.equal(g.y,30);assert.equal(g.width,30);
});
test('translation preserves geometry and immutable resource identity',()=>{
 const resource=Object.freeze({key:'fixture'}),f=Object.freeze({...frame({rotation:37}),resource});
 const g=translateImage(f,7,-4);
 assert.equal(g.resource,resource);assert.equal(g.x,27);assert.equal(g.y,26);
 assert.equal(g.rotation,f.rotation);assert.equal(g.crop,f.crop);
 assert.equal(f.x,20);
});
test('mixed z-order commands preserve relative order and avoid no-op history',()=>{
 const objects=['image-a','pen','image-b','marker','shape'].map((id,i)=>Object.freeze({id,tool:['image','pen','image','marker','shape'][i]}));
 Object.freeze(objects);
 const picked=['image-a','image-b'],ids=arr=>arr.map(o=>o.id);
 assert.deepEqual(ids(reorderInkObjects(objects,picked,'front')),['pen','marker','shape','image-a','image-b']);
 assert.deepEqual(ids(reorderInkObjects(objects,picked,'back')),['image-a','image-b','pen','marker','shape']);
 assert.deepEqual(ids(reorderInkObjects(objects,picked,'forward')),['pen','image-a','marker','image-b','shape']);
 assert.deepEqual(ids(reorderInkObjects(objects,picked,'backward')),['image-a','image-b','pen','marker','shape']);
 assert.equal(reorderInkObjects(objects,[],'front'),objects);
 assert.equal(reorderInkObjects(objects,['shape'],'forward'),objects);
 assert.equal(reorderInkObjects(objects,['image-a'],'backward'),objects);
 assert.throws(()=>reorderInkObjects(objects,picked,'unknown'));
});
test('mixed contiguous selection steps as a block',()=>{
 const objects=['a','b','c','d','e'].map(id=>({id}));
 const ids=x=>x.map(o=>o.id);
 assert.deepEqual(ids(reorderInkObjects(objects,['b','c'],'forward')),['a','d','b','c','e']);
 assert.deepEqual(ids(reorderInkObjects(objects,['b','c'],'backward')),['b','c','a','d','e']);
});
