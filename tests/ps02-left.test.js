import test from 'node:test';
import assert from 'node:assert/strict';
import {PS02_ELEMENTS,PS02_LEFT_SECTIONS,ps02MakeElement} from '../src/core/ps02-left.js';
import {PS_ELEMENTS} from '../src/core/ps-catalog.js';
import {validateStudioProject} from '../src/core/studio-model.js';
test('each of the nine tool sections has unique and reachable nested group IDs',()=>{
 assert.equal(PS02_LEFT_SECTIONS.length,9);assert.equal(new Set(PS02_LEFT_SECTIONS.map(x=>x.id)).size,9);for(const s of PS02_LEFT_SECTIONS){assert.ok(s.tabs.length>=3);assert.equal(s.tabs.length,new Set(s.tabs.map(x=>x[0])).size);}
});
test('all element previews and insertion use validated editable geometry; underlying specimens are independent',()=>{
 const keys=new Set(PS02_ELEMENTS.map(x=>x.id));assert.equal(keys.size,PS02_ELEMENTS.length);assert.equal(new Set(PS02_ELEMENTS.map(x=>x.group)).size,8);for(const {id} of PS_ELEMENTS)assert.ok(keys.has(id));
 for(const {id} of PS02_ELEMENTS)for(const [w,h] of [[64,64],[64,4096],[4096,4096],[1280,720],[720,1280],[640,420],[3000,4000]]){
  const a=ps02MakeElement(id,w,h),b=ps02MakeElement(id,w,h);assert.ok(a.length,id);assert.notStrictEqual(a,b);assert.equal(new Set(a.map(x=>x.id)).size,a.length,id);
  assert.doesNotThrow(()=>validateStudioProject({version:1,width:w,height:h,bg:'#ffffff',transparent:false,strokes:a}),id);
  for(const s of a){assert.ok(s.points.flat().every(Number.isFinite),id);if(s.tool==='image'){assert.match(s.src,/^data:image\//);assert.ok(s.crop.x+s.crop.w<=1+1e-10);}}
 }assert.deepEqual(ps02MakeElement('tile-missing'),[]);
});
test('expanded shelf preserves native image masks, different frame ratios and editable contact sheet',()=>{
 const c=ps02MakeElement('tile-circle'),r=ps02MakeElement('tile-round'),strip=ps02MakeElement('tile-roll');assert.equal(c[0].mask,'circle');assert.equal(r[0].mask,'round');assert.equal(strip.filter(x=>x.tool==='image').length,3);assert.equal(new Set(strip.filter(x=>x.tool==='image').map(x=>x.src)).size,3);
});