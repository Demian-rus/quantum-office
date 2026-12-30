import test from 'node:test';
import assert from 'node:assert/strict';
import {PS_PHOTO_LOOKS,psLookAdjust,psCoverCrop,psLumCurveLUT,psPhotoCoordinate,psPhotoHistogram,validatePhotoExtras} from '../src/core/studio-photo.js';
import {psPhotoTone} from '../src/core/ps-photo-editor.js';
test('PS photo framing: cover retains real aspect, center and dimensions; invalid input rejected',()=>{
 for(const [w,h,a,b] of [[4000,3000,1080,1920],[3000,4000,1200,600],[640,640,640,640]]){
  const c=psCoverCrop(w,h,a,b);assert.ok(Math.abs((c.w*w)/(c.h*h)-a/b)<1e-10);assert.ok(Math.abs(c.x+c.w/2-.5)<1e-10&&Math.abs(c.y+c.h/2-.5)<1e-10);
 }assert.throws(()=>psCoverCrop(0,200,30,30));
});
test('PS photo horizon forward and inverse agree and cover all four corners',()=>{
 for(const angle of [-45,-13.7,0,9.3,45])for(const [w,h] of [[10,90],[1920,1080],[320,320]])for(const [x,y] of [[0,0],[1,0],[0,1],[1,1],[.29,.89]]){
  const p=psPhotoCoordinate(x,y,angle,w,h,true);assert.ok(p.every(t=>t>=-1e-9&&t<=1+1e-9));const q=psPhotoCoordinate(...p,angle,w,h);assert.ok(Math.hypot(q[0]-x,q[1]-y)<1e-9);
 }});
test('PS photo original RGBA untouched by independent controls, neutral is identity, masked transparent samples ignored',()=>{
 const src=new Uint8ClampedArray([32,100,150,255,140,130,180,128,255,0,0,0]);
 const corrected=a=>psPhotoTone(new Uint8ClampedArray(src),3,1,a);
 assert.deepEqual(corrected({}),src);assert.notDeepEqual(corrected({brightness:145}),corrected({exposure:1}));
 for(const a of [{whites:45},{blacks:50},{vibrance:50},{temperature:-40},{tint:32},{sharpness:30,highlights:-31},{shadows:48},{grain:65},{curve:[[0,0],[.5,.75],[1,1]]}]){
  const b=corrected(a);assert.deepEqual([b[3],b[7],...b.slice(8)],[255,128,255,0,0,0]);assert.notDeepEqual(b,src);
 }assert.deepEqual(corrected({grain:33}),corrected({grain:33}));
});
test('PS photo presets are distinct parametric editable recipes; 0% visually neutral',()=>{
 const sample=new Uint8ClampedArray([32,98,210,255,130,180,51,255,218,190,75,255]),outputs=new Set();
 for(const [id,n,recipe] of PS_PHOTO_LOOKS){assert.ok(n&&Object.keys(recipe).length>2);assert.deepEqual(psLookAdjust(id),recipe);assert.deepEqual(psPhotoTone(sample.slice(),3,1,psLookAdjust(id,0)),sample);outputs.add(String(psPhotoTone(sample.slice(),3,1,psLookAdjust(id,100))));}assert.equal(outputs.size,12);assert.throws(()=>psLookAdjust('broken'));
});
test('PS photo luminance ramp and 64-bin histogram treat partial alpha by coverage',()=>{
 const ramp=psLumCurveLUT([[0,0],[.5,.8],[1,1]]);assert.ok(Math.abs(ramp[127]-.8)<.004&&ramp[255]===1);
 const bins=psPhotoHistogram([255,0,0,0,0,0,0,255,255,255,255,128]);assert.equal(bins.length,64);assert.equal(bins[0],1);assert.equal(bins[63],128/255);assert.equal(bins.reduce((a,b)=>a+b),1+128/255);
});
test('PS photo schemas preserve normalized strokes, reject invalid curves, dimensions, opacity and malformed stacks',()=>{
 const s={mode:'add',radius:.1,softness:.3,opacity:.8,points:[[.1,.2],[.4,.5]]},m={version:1,invert:false,effect:'cutout',amount:67,strokes:[s]};
 assert.equal(validatePhotoExtras({localMasks:[m,{...m,effect:'shade'}],straighten:23.1,photoLook:{id:'portrait',intensity:25},adjust:{whites:-25,curve:[[0,0],[.2,.3],[1,1]]}}),true);
 for(const o of [{straighten:Infinity},{adjust:{grain:101}},{localMasks:Array(5).fill(m)},{localMasks:[{...m,strokes:[{...s,points:[[1,2]]}]}]},{localMask:{...m,effect:'nested'}},{adjust:{curve:[[0,0],[0,.7],[1,1]]}},{photoLook:{id:'?',intensity:10}},{localMask:{...m,amount:-.2}},{localMask:{...m,strokes:Array(513).fill(s)}}])assert.throws(()=>validatePhotoExtras(o));
});

