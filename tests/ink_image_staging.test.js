import test from 'node:test';
import assert from 'node:assert/strict';
import {inkRasterHeader,stageInkRaster,inkConditionFigures} from '../src/core/ink/image-staging.js';
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0uUAAAAASUVORK5CYII=','base64'));
const data='data:image/png;base64,'+Buffer.from(png).toString('base64');
test('reads PNG IHDR before raster decode',()=>{
 assert.deepEqual(inkRasterHeader(png),{mime:'image/png',width:1,height:1});
 const huge=png.slice();new DataView(huge.buffer).setUint32(16,100000);
 assert.equal(inkRasterHeader(huge).width,100000);
 assert.throws(()=>inkRasterHeader(png.subarray(0,20)));
 assert.throws(()=>inkRasterHeader(new Uint8Array(100)));
});
test('JPEG SOF and WebP header dimensions',()=>{
 const jpeg=Uint8Array.from([255,216,255,192,0,11,8,0,10,0,20,1,1,17,0,255,217]);
 assert.deepEqual(inkRasterHeader(jpeg),{mime:'image/jpeg',width:20,height:10});
 const webp=new Uint8Array(26),v=new DataView(webp.buffer);
 webp.set(Buffer.from('RIFF'),0);v.setUint32(4,18,true);webp.set(Buffer.from('WEBPVP8L'),8);v.setUint32(16,5,true);
 webp[20]=0x2f;v.setUint32(21,19|(9<<14),true);
 assert.deepEqual(inkRasterHeader(webp),{mime:'image/webp',width:20,height:10});
 assert.throws(()=>inkRasterHeader(webp.subarray(0,25)));
});
test('staged raster hashes original bytes, same bytes give same key',async()=>{
 // Node has no browser image decoder; test injection covers staging, not actual raster decoding.
 const decode=async asset=>{assert.deepEqual(new Uint8Array(asset.bytes),png);return {width:1,height:1};};
 const a=await stageInkRaster(new Blob([png],{type:'image/png'}),{maxPixels:100,decode});
 const b=await stageInkRaster(new Blob([png]),{maxPixels:100,decode});
 assert.equal(a.ref.key,b.ref.key);assert.equal(a.ref.kind,'raster');
 assert.match(a.ref.key,/^image\/png:[a-f0-9]{64}$/);assert.equal(a.ref.size,png.length);
 assert.deepEqual(new Uint8Array(a.asset.bytes),png);
});
test('reject before decode on pixel limit, invalid MIME, bad signature or no policy',async()=>{
 let called=0;const decode=async()=>{called++;return {width:1,height:1};};
 const huge=png.slice();new DataView(huge.buffer).setUint32(16,100000);
 await assert.rejects(stageInkRaster(new Blob([huge]),{maxPixels:100,decode}),/пиксел/);
 await assert.rejects(stageInkRaster(new Blob([png],{type:'image/jpeg'}),{maxPixels:100,decode}));
 await assert.rejects(stageInkRaster(new Blob(['<svg/>']),{maxPixels:100,decode}));
 await assert.rejects(stageInkRaster(new Blob([png]),{decode}));
 assert.equal(called,0);
 await assert.rejects(stageInkRaster(new Blob([png]),{maxPixels:100,decode:async()=>undefined}));
});
test('copy candidates include only condition figures and clone vector models',()=>{
 const source={figure:'graph',graph:{points:[{x:0,y:0},{x:1,y:2}]},illustrations:[
  {id:'a',kind:'diagram',part:'prompt',model:[{kind:'line',x:10,y:20,x2:30,y2:40}]},
  {id:'b',kind:'image',part:'matching',data},
  {id:'secret',kind:'image',part:'solution',data},
  {id:'answer',kind:'image',part:'answer',data}
 ]};
 const result=inkConditionFigures(source);
 assert.deepEqual(result.map(x=>[x.id,x.kind]),[['primary','graph'],['gallery:a','diagram'],['gallery:b','image']]);
 result[0].value.points[0].x=100;result[1].value[0].x=200;
 assert.equal(source.graph.points[0].x,0);assert.equal(source.illustrations[0].model[0].x,10);
 assert.equal(result[2].value,data);
 assert.throws(()=>inkConditionFigures({figure:'image',image:'https://example.test/x.png'}));
});
