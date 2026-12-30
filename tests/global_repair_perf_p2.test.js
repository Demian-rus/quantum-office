import {createHash} from 'node:crypto';import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import * as photo from '../src/core/studio-photo.js';import * as studio from '../src/core/studio-model.js';
const get=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('QO-023 large preview yields, can cancel, and is byte-exact with synchronous export including sharpened edges',async()=>{
 const data=Uint8ClampedArray.from({length:259*101*4},(_,i)=>(i*31+17)%256);for(const opts of [{gamma:1.6,vignette:48,temperature:37},{sharpness:66,shadows:-34,tint:21}]){
  const expected=opts.sharpness?'3f3e4b1edd9e2f289f0538ec71db2f3132a3da9057b87d75fa912b816dc68d62':'572a2b17540ae6a897b2f06a5fd788288ff49fc46f8e6a41cf8a1e4f8738b8d9';let ticks=0;const actual=await photo.adjustPhotoPixelsAsync(data,259,101,opts,{now:()=>1,budgetMs:0,yieldTurn:async()=>{ticks++}});assert.deepEqual(actual,photo.adjustPhotoPixels(data,259,101,opts));assert.equal(createHash('sha256').update(actual).digest('hex'),expected);assert.ok(ticks>1);
 }
 let live=true;const cancelled=await photo.adjustPhotoPixelsAsync(data,259,101,{sharpness:90},{now:()=>1,budgetMs:0,yieldTurn:async()=>{live=false},isCurrent:()=>live});assert.equal(cancelled,null);
});
test('QO-024 far pen sweep skips curve construction yet retains precise on-curve hit and endpoint caps',()=>{
 const ctx=vm.createContext({});vm.runInContext(get('src/core/ink/board-geometry.js'),ctx);let curves=0;const Real=ctx.QuantumInkBoard.AdaptivePenCenterline;
 ctx.QuantumInkBoard={...ctx.QuantumInkBoard,AdaptivePenCenterline:class extends Real{constructor(...a){super(...a);curves++}}};
 vm.runInContext(get('src/core/ink/ink.js'),ctx);const ink=ctx.QuantumInk;const st={tool:'pen',widthMm:1,captureScale:3,points:[[3,3],[8,6],[9,9],[12,12]]};assert.equal(ink.hitStroke(st,{x:100,y:100},{x:101,y:102},1),false);assert.equal(curves,0);
 assert.equal(ink.hitStroke(st,{x:1.5,y:3},{x:1.5,y:3},1),true);assert.equal(ink.hitStroke(st,{x:12,y:12},{x:15,y:12},0),true);assert.equal(curves,1);
});
test('QO-025 unchanged strokes share undo snapshots; live mutation and independent file state never alias history',()=>{
 const main=get('src/main.js'),ctx=vm.createContext({structuredClone,qoPhotoHasBackgroundOpacity:false,qoPhotoBackgroundOpacity:1,qoPhotoFile:'k',qoPhotoCanvasW:128,qoPhotoCanvasH:128,qoPhotoBG:'#ffffff',qoPhotoTransparent:false,qoPhotoAdjust:{},qoPhotoImageSrc:'',qoPhotoStrokes:[{id:'pen',points:[[1,2]]},{id:'stamp',points:[[5,6]],extra:{shape:'s'}}],qoPhotoHistory:[],qoPhotoRedo:[],...studio});
 vm.runInContext(main.slice(main.indexOf('function qoPhotoState('),main.indexOf('function qoPhotoLoadImageSrc(')),ctx);ctx.qoPhotoSnapshot();ctx.qoPhotoStrokes[0].points[0][0]=42;ctx.qoPhotoSnapshot();const [a,b]=ctx.qoPhotoHistory;
 assert.equal(a.strokes[0].points[0][0],1);assert.equal(b.strokes[0].points[0][0],42);assert.equal(a.strokes[1],b.strokes[1]);assert.notEqual(b.strokes[0],ctx.qoPhotoStrokes[0]);ctx.qoPhotoStrokes[1].extra.shape='t';ctx.qoPhotoSnapshot();assert.equal(a.strokes[1].extra.shape,'s');assert.equal(ctx.qoPhotoHistory[2].strokes[1].extra.shape,'t');
 const external=ctx.qoPhotoState();external.strokes[1].points[0][0]=88;assert.equal(a.strokes[1].points[0][0],5);
});
test('QO-026 replacing document prunes only unreachable decoded images; background/active images stay live',()=>{
 const main=get('src/main.js'),ctx=vm.createContext({validateStudioProject:structuredClone,qoPhotoCompare:false,qoPhotoStrokes:[],qoPhotoSelectedIds:new Set,qoPhotoCounter:0,qoPhotoImages:new Map([['keep',{}],['bg',{}],['gone',{}]]),qoPhotoPixelCache:new Map(),qoPhotoPreviewJobs:new Map(),qoPhotoLoadImageSrc(){},qoPhotoPruneImages:studio.qoPhotoPruneImages});
 vm.runInContext(main.slice(main.indexOf('function qoPhotoApplyState('),main.indexOf('\n',main.indexOf('function qoPhotoApplyState('))),ctx);
 ctx.qoPhotoApplyState({version:1,width:128,height:128,strokes:[{id:'a',tool:'image',src:'keep'}],imageSrc:'bg'});assert.deepEqual([...ctx.qoPhotoImages.keys()],['keep','bg']);
});
test('QO-024 broad and exact path agree over curved pen/marker queries, tangent and restored identities',()=>{
 const mod=get('src/core/ink/ink.js'),ref=mod.replace('if(penOutsideSweep(stroke,from,to,radius))return false;','');assert.notEqual(ref,mod);
 const make=src=>{const box=vm.createContext({});vm.runInContext(get('src/core/ink/board-geometry.js')+'\n'+src,box);return box.QuantumInk.hitStroke};const hit=make(mod),exact=make(ref);let seed=131,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 let matched=0,missed=0;for(const tool of ['pen','inkPen','marker'])for(let n=0;n<6;n++){
  const st={tool,widthMm:.1+rand()*2,captureScale:1+5*rand(),points:Array.from({length:10},(_,i)=>[i*.9+1,4+Math.sin(i*.8+n)*2])};
  for(let i=0;i<60;i++){const a={x:rand()*16-3,y:rand()*14-3},b={x:a.x+rand()*4-2,y:a.y+rand()*4-2},r=rand()*1.5;const oracle=exact(st,a,b,r);assert.equal(hit(st,a,b,r),oracle);oracle?matched++:missed++}
 }assert.ok(matched>20&&missed>20);
});
test('QO-023 a superseded large preview cannot paint its stale result and immediate export has exact correction',async()=>{
 const src=get('src/main.js'),timers=[],calls=[],ctx=vm.createContext({setTimeout:fn=>timers.push(fn),qoPhotoPixelCache:new Map(),qoPhotoSelectedId:'i',qoPhotoStrokes:[],PHOTO_ADVANCED:photo.PHOTO_ADVANCED,adjustPhotoPixels:photo.adjustPhotoPixels,adjustPhotoPixelsAsync:photo.adjustPhotoPixelsAsync,document:{getElementById:()=>({}),createElement(){const canvas={};canvas.getContext=()=>({drawImage(){},getImageData(){return {data:Uint8ClampedArray.from({length:canvas.width*canvas.height*4},(_,i)=>(i*31+17)%256)}},putImageData(d){canvas.saved=d.data;calls.push(1)}});return canvas}},qoPhotoRender(){calls.push('render')},status(){}});vm.runInContext(src.slice(src.indexOf('let qoPhotoPreview=null'),src.indexOf('function qoPhotoDrawPhotoPixels')),ctx);
 const image={naturalWidth:520,naturalHeight:520},crop={x:0,y:0,w:1,h:1},o={id:'i',adjust:{gamma:1.6}};ctx.qoPhotoStrokes=[o];
 assert.equal(ctx.qoPhotoRaster(o,image,crop,520,520,true),null);o.adjust={gamma:1.2};assert.equal(ctx.qoPhotoRaster(o,image,crop,520,520,true),null);await timers.shift()();assert.equal(calls.length,0);
 const actual=ctx.qoPhotoRaster(o,image,crop,520,520,false);assert.ok(actual.saved.length>0);await timers.shift()();assert.equal(ctx.qoPhotoRaster(o,image,crop,520,520,true).saved[0],actual.saved[0]);
});
