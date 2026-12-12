import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/core/ink/board-geometry.js';
import '../src/core/ink/shapes.js';
import '../src/core/ink/image-model.js';
import '../src/core/ink/ink.js';
import '../demos/ink-bank/contract.js';
import {uniformInkScaleInterval} from '../src/core/ink/image-geometry.js';
const ref={kind:'raster',key:'image/png:'+'a'.repeat(64),mime:'image/png',sha256:'a'.repeat(64),size:100,width:800,height:400};
const image={id:'img',tool:'image',resource:ref,x:20,y:30,width:40,height:20,rotation:0,crop:{left:0,top:0,right:1,bottom:1}};
const pen={id:'pen',tool:'pen',profile:'adaptive-pen-v1',color:'#000000',widthMm:.6,captureScale:4,points:[[15,20],[25,30]]};
test('v3 model references only; preserves version on subsequent shape add and undo/redo',()=>{
 const book=new QuantumInk.Notebook(),page=book.model.pages[0];
 book.editPage(page.id,p=>({...p,strokes:[pen]}));
 const before=book.serialize();book.editPage(page.id,p=>({...p,strokes:[...p.strokes,image]}),3);
 const shape={id:'s',tool:'shape',shape:'line',points:[[20,10],[40,20]],color:'#000000',widthMm:.4,fill:null};
 book.editPage(page.id,p=>({...p,strokes:[...p.strokes,shape]}),2);
 assert.equal(book.model.version,3);QuantumInk.validateModel(book.model);
 assert.equal(QuantumInkImages.refs([book.model]).size,1);book.undo();book.undo();assert.equal(book.serialize(),before);book.redo();assert.equal(book.model.version,3);
});
test('image validator rejects distortion, extreme crop, hidden object and conflicting resource identity',()=>{
 assert.doesNotThrow(()=>QuantumInkImages.validate(image));
 for(const v of [{width:41},{x:900},{rotation:360},{crop:{left:0,top:0,right:.000001,bottom:1}},{resource:{...ref,size:0}},{data:'raw bytes'}])assert.throws(()=>QuantumInkImages.validate({...image,...v}));
 const model={version:3,pages:[{id:'p',grid:true,strokes:[image,{...image,id:'b',resource:{...ref,size:101}}]}]};
 assert.throws(()=>QuantumInkImages.refs([model]));
 assert.throws(()=>QuantumInk.validateModel({...model,version:2}));
});
test('uniform mixed group limit preserves image intersection and stroke bounds',()=>{
 const a={x:15,y:20},limit=uniformInkScaleInterval([image,pen],a);
 assert.ok(limit.min<=1&&limit.max>=1);
 for(const k of [limit.min,1,limit.max*.999]){
  const transformed={...image,x:a.x+(image.x-a.x)*k,y:a.y+(image.y-a.y)*k,width:image.width*k,height:image.height*k};
  assert.doesNotThrow(()=>QuantumInkImages.validate(transformed));
 }
});
test('legacy attachment bytes unchanged; v3 envelope refuses legacy model mismatch',async()=>{
 const identity={bankId:'b',taskId:'t',born:'2026-12-12',generation:'g'};
 const layout=[{markup:'',boxes:[],lines:[],cssHash:'a'.repeat(64)}];
 const v2={version:1,pages:[{id:'p',grid:true,strokes:[pen]}]};
 const old=await InkContract.attachment(identity,1,{id:'t'},layout,v2);
 assert.equal(old.version,2);await InkContract.verify(old);
 const v3={version:3,pages:[{id:'p',grid:true,strokes:[pen,image]}]};
 const a=await InkContract.attachment(identity,2,{id:'t'},layout,v3);assert.equal(a.version,3);await InkContract.verify(a);
 await assert.rejects(InkContract.verify({...a,version:2}));
});
